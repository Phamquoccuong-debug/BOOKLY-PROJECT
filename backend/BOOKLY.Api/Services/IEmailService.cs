namespace BOOKLY.Api.Services;

public class EmailDeliveryException : Exception
{
    public EmailDeliveryException(string message, Exception? innerException = null)
        : base(message, innerException)
    {
    }
}

/// <summary>
/// Abstraction for sending transactional authentication emails (OTP codes for registration and password reset).
/// </summary>
public interface IEmailService
{
    Task SendOtpEmailAsync(
        string recipientEmail,
        string otpCode,
        string purpose,
        int expiresMinutes,
        CancellationToken cancellationToken = default);
}
