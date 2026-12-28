using System.Security.Cryptography;
using System.Text;
using BOOKLY.Api.Data;
using BOOKLY.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace BOOKLY.Api.Services;

public static class EmailOtpPurposes
{
    public const string Register = "REGISTER";
    public const string PasswordReset = "PASSWORD_RESET";
}

public record OtpSendResult(
    bool Succeeded,
    bool CooldownActive = false,
    int RetryAfterSeconds = 0,
    string? ErrorMessage = null);

public record OtpVerifyResult(
    bool Succeeded,
    EmailOtpCode? MatchedEntity = null,
    string? ErrorMessage = null);

public interface IEmailOtpService
{
    Task<OtpSendResult> IssueAndSendOtpAsync(
        string email,
        string purpose,
        CancellationToken cancellationToken = default);

    Task<OtpVerifyResult> VerifyOtpAsync(
        string email,
        string purpose,
        string otpCode,
        CancellationToken cancellationToken = default);
}

public class EmailOtpService : IEmailOtpService
{
    public const int OtpExpiryMinutes = 10;
    public const int ResendCooldownSeconds = 60;
    public const int MaxAttempts = 5;

    private readonly ApplicationDbContext _context;
    private readonly IEmailService _emailService;

    public EmailOtpService(
        ApplicationDbContext context,
        IEmailService emailService)
    {
        _context = context;
        _emailService = emailService;
    }

    public static string GenerateSixDigitCode()
    {
        return RandomNumberGenerator.GetInt32(100_000, 1_000_000).ToString("D6");
    }

    public static bool IsValidSixDigitCode(string? code)
    {
        if (string.IsNullOrWhiteSpace(code)) return false;
        var trimmed = code.Trim();
        if (trimmed.Length != 6) return false;
        foreach (var ch in trimmed)
        {
            if (ch < '0' || ch > '9') return false;
        }
        return true;
    }

    public static string ComputeCodeHash(string normalizedEmail, string purpose, string code)
    {
        var canonical = $"{normalizedEmail.Trim().ToLowerInvariant()}|{purpose.Trim().ToUpperInvariant()}|{code.Trim()}";
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(canonical));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }

    public async Task<OtpSendResult> IssueAndSendOtpAsync(
        string email,
        string purpose,
        CancellationToken cancellationToken = default)
    {
        var normalizedEmail = email.Trim().ToLowerInvariant();
        var normalizedPurpose = purpose.Trim().ToUpperInvariant();
        var now = DateTime.UtcNow;

        // Enforce 60-second resend cooldown
        var latestCreatedAt = await _context.EmailOtpCodes
            .AsNoTracking()
            .Where(o => o.Email == normalizedEmail && o.Purpose == normalizedPurpose)
            .OrderByDescending(o => o.CreatedAt)
            .Select(o => (DateTime?)o.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        if (latestCreatedAt.HasValue)
        {
            var elapsedSeconds = (now - latestCreatedAt.Value).TotalSeconds;
            if (elapsedSeconds < ResendCooldownSeconds)
            {
                var remaining = Math.Max(1, (int)Math.Ceiling(ResendCooldownSeconds - elapsedSeconds));
                return new OtpSendResult(
                    Succeeded: false,
                    CooldownActive: true,
                    RetryAfterSeconds: remaining,
                    ErrorMessage: $"Vui lòng đợi {remaining} giây trước khi yêu cầu gửi lại mã mới.");
            }
        }

        // Invalidate any previous active OTPs for this (email, purpose)
        var previousActive = await _context.EmailOtpCodes
            .Where(o => o.Email == normalizedEmail && o.Purpose == normalizedPurpose && o.ConsumedAt == null)
            .ToListAsync(cancellationToken);

        foreach (var old in previousActive)
        {
            old.ConsumedAt = now;
        }

        var plainCode = GenerateSixDigitCode();
        var entity = new EmailOtpCode
        {
            Email = normalizedEmail,
            Purpose = normalizedPurpose,
            CodeHash = ComputeCodeHash(normalizedEmail, normalizedPurpose, plainCode),
            ExpiresAt = now.AddMinutes(OtpExpiryMinutes),
            AttemptCount = 0,
            CreatedAt = now
        };

        _context.EmailOtpCodes.Add(entity);
        await _context.SaveChangesAsync(cancellationToken);

        try
        {
            await _emailService.SendOtpEmailAsync(
                normalizedEmail,
                plainCode,
                normalizedPurpose,
                OtpExpiryMinutes,
                cancellationToken);
            return new OtpSendResult(Succeeded: true);
        }
        catch (EmailDeliveryException ex)
        {
            // Roll back this OTP row so the user is not stuck waiting on cooldown after a delivery error
            _context.EmailOtpCodes.Remove(entity);
            await _context.SaveChangesAsync(cancellationToken);
            return new OtpSendResult(Succeeded: false, ErrorMessage: ex.Message);
        }
    }

    public async Task<OtpVerifyResult> VerifyOtpAsync(
        string email,
        string purpose,
        string otpCode,
        CancellationToken cancellationToken = default)
    {
        if (!IsValidSixDigitCode(otpCode))
        {
            return new OtpVerifyResult(
                Succeeded: false,
                ErrorMessage: "Mã xác thực OTP phải gồm đúng 6 chữ số.");
        }

        var normalizedEmail = email.Trim().ToLowerInvariant();
        var normalizedPurpose = purpose.Trim().ToUpperInvariant();
        var now = DateTime.UtcNow;

        var activeOtp = await _context.EmailOtpCodes
            .Where(o => o.Email == normalizedEmail && o.Purpose == normalizedPurpose && o.ConsumedAt == null)
            .OrderByDescending(o => o.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        if (activeOtp is null || activeOtp.ExpiresAt <= now)
        {
            if (activeOtp is not null)
            {
                activeOtp.ConsumedAt = now;
                await _context.SaveChangesAsync(cancellationToken);
            }

            return new OtpVerifyResult(
                Succeeded: false,
                ErrorMessage: "Mã OTP không tồn tại hoặc đã hết hạn. Vui lòng yêu cầu gửi mã mới.");
        }

        if (activeOtp.AttemptCount >= MaxAttempts)
        {
            activeOtp.ConsumedAt = now;
            await _context.SaveChangesAsync(cancellationToken);
            return new OtpVerifyResult(
                Succeeded: false,
                ErrorMessage: "Mã OTP đã bị vô hiệu hóa do nhập sai quá số lần cho phép. Vui lòng gửi lại mã mới.");
        }

        var expectedHash = ComputeCodeHash(normalizedEmail, normalizedPurpose, otpCode);
        var isMatch = CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(activeOtp.CodeHash),
            Encoding.UTF8.GetBytes(expectedHash));

        if (!isMatch)
        {
            activeOtp.AttemptCount += 1;
            var remaining = MaxAttempts - activeOtp.AttemptCount;
            if (remaining <= 0)
            {
                activeOtp.ConsumedAt = now;
            }
            await _context.SaveChangesAsync(cancellationToken);

            return new OtpVerifyResult(
                Succeeded: false,
                ErrorMessage: remaining > 0
                    ? $"Mã OTP không chính xác (còn {remaining} lần thử)."
                    : "Bạn đã nhập sai mã OTP quá 5 lần. Vui lòng yêu cầu gửi mã mới.");
        }

        return new OtpVerifyResult(Succeeded: true, MatchedEntity: activeOtp);
    }
}
