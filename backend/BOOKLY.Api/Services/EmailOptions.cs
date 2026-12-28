namespace BOOKLY.Api.Services;

/// <summary>
/// Email delivery configuration supporting Console logging (local dev) and SMTP (Gmail App Password or custom SMTP).
/// </summary>
public class EmailOptions
{
    public const string SectionName = "Email";

    /// <summary>
    /// Active provider: "Console" (default for local dev) or "Smtp".
    /// </summary>
    public string Provider { get; set; } = "Console";

    public string Host { get; set; } = "smtp.gmail.com";
    public int Port { get; set; } = 587;
    public bool EnableSsl { get; set; } = true;
    public string Username { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string FromEmail { get; set; } = string.Empty;
    public string FromName { get; set; } = "BooKory";
}
