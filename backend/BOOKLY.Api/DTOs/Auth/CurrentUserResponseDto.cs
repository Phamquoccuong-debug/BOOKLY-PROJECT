namespace BOOKLY.Api.DTOs.Auth;

/// <summary>
/// Response data returned for the currently authenticated user.
/// Contains only non-sensitive account information.
/// </summary>
public class CurrentUserResponseDto
{
    public int UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
}
