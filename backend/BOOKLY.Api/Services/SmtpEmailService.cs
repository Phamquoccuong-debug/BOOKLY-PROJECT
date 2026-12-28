using System.Net;
using System.Net.Mail;
using System.Text;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace BOOKLY.Api.Services;

/// <summary>
/// Sends transactional Vietnamese OTP emails over SMTP (e.g. Gmail SMTP port 587 with App Password)
/// using built-in System.Net.Mail without extra NuGet dependencies.
/// </summary>
public class SmtpEmailService : IEmailService
{
    private readonly EmailOptions _options;
    private readonly ILogger<SmtpEmailService> _logger;

    public SmtpEmailService(
        IOptions<EmailOptions> options,
        ILogger<SmtpEmailService> logger)
    {
        _options = options.Value;
        _logger = logger;
    }

    public async Task SendOtpEmailAsync(
        string recipientEmail,
        string otpCode,
        string purpose,
        int expiresMinutes,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(_options.Host) ||
            string.IsNullOrWhiteSpace(_options.Username) ||
            string.IsNullOrWhiteSpace(_options.Password))
        {
            throw new EmailDeliveryException(
                "Máy chủ chưa cấu hình đầy đủ thông tin SMTP để gửi email xác thực.");
        }

        var isRegister = string.Equals(purpose, EmailOtpPurposes.Register, StringComparison.OrdinalIgnoreCase);
        var subject = isRegister
            ? $"[BooKory] Mã xác thực đăng ký tài khoản: {otpCode}"
            : $"[BooKory] Mã xác thực đặt lại mật khẩu: {otpCode}";

        var heading = isRegister
            ? "Xác thực email đăng ký tài khoản"
            : "Đặt lại mật khẩu tài khoản";

        var intro = isRegister
            ? "Cảm ơn bạn đã đăng ký tài khoản tại <strong>BooKory</strong>. Vui lòng nhập mã OTP 6 chữ số bên dưới để hoàn tất tạo tài khoản:"
            : "Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản <strong>BooKory</strong> của bạn. Vui lòng nhập mã OTP 6 chữ số bên dưới:";

        var htmlBody = $"""
            <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#FAF7F2;color:#1E1E1E;border:1px solid #E8E1D8;border-radius:12px;">
              <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#B83A2E;">BOOKORY</p>
              <h2 style="margin:0 0 12px;font-size:20px;color:#1E1E1E;">{heading}</h2>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#4B5563;">{intro}</p>
              <div style="background:#FFFFFF;border:1px solid #F65D4E;border-radius:10px;padding:18px;text-align:center;margin:0 0 20px;">
                <span style="font-family:Consolas,monospace;font-size:32px;font-weight:700;letter-spacing:10px;color:#B83A2E;">{otpCode}</span>
              </div>
              <p style="margin:0 0 8px;font-size:13px;color:#4B5563;">Mã xác thực có hiệu lực trong <strong>{expiresMinutes} phút</strong> và chỉ sử dụng 1 lần.</p>
              <p style="margin:0;font-size:12px;color:#6B7280;">Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email này và không chia sẻ mã cho bất kỳ ai.</p>
            </div>
            """;

        var fromAddress = string.IsNullOrWhiteSpace(_options.FromEmail)
            ? _options.Username.Trim()
            : _options.FromEmail.Trim();
        var fromName = string.IsNullOrWhiteSpace(_options.FromName)
            ? "BooKory"
            : _options.FromName.Trim();

        try
        {
            using var message = new MailMessage
            {
                From = new MailAddress(fromAddress, fromName, Encoding.UTF8),
                Subject = subject,
                SubjectEncoding = Encoding.UTF8,
                Body = htmlBody,
                BodyEncoding = Encoding.UTF8,
                IsBodyHtml = true
            };
            message.To.Add(new MailAddress(recipientEmail));

            using var client = new SmtpClient(_options.Host.Trim(), _options.Port)
            {
                EnableSsl = _options.EnableSsl,
                DeliveryMethod = SmtpDeliveryMethod.Network,
                UseDefaultCredentials = false,
                Credentials = new NetworkCredential(_options.Username.Trim(), _options.Password),
                Timeout = 15_000
            };

            await client.SendMailAsync(message, cancellationToken);
            _logger.LogInformation(
                "Sent {Purpose} OTP email to {Email} via SMTP host {Host}.",
                purpose,
                recipientEmail,
                _options.Host);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogError(ex, "SMTP delivery failed for {Email} ({Purpose}).", recipientEmail, purpose);
            throw new EmailDeliveryException(
                "Không thể gửi email xác thực lúc này. Vui lòng kiểm tra địa chỉ email và thử lại sau.",
                ex);
        }
    }
}
