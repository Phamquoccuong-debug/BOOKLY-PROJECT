using Microsoft.Extensions.Logging;

namespace BOOKLY.Api.Services;

/// <summary>
/// Development fallback email service that writes OTP codes cleanly to application logs
/// without requiring external SMTP credentials.
/// </summary>
public class ConsoleEmailService : IEmailService
{
    private readonly ILogger<ConsoleEmailService> _logger;

    public ConsoleEmailService(ILogger<ConsoleEmailService> logger)
    {
        _logger = logger;
    }

    public Task SendOtpEmailAsync(
        string recipientEmail,
        string otpCode,
        string purpose,
        int expiresMinutes,
        CancellationToken cancellationToken = default)
    {
        _logger.LogInformation(
            "[BooKory Email Console] To={Email} | Purpose={Purpose} | OTP={OtpCode} | ExpiresIn={Minutes}m",
            recipientEmail,
            purpose,
            otpCode,
            expiresMinutes);

        return Task.CompletedTask;
    }
}
