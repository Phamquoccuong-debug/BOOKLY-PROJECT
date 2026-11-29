namespace BOOKLY.Api.DTOs.Auth;

/// <summary>
/// Response data returned upon successful user registration.
/// </summary>
public class RegisterResponseDto
{
    public int UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
}
