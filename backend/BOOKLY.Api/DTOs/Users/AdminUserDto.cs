using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Users;

public class AdminUserItemDto
{
    public int Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string Role { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int OrderCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class UpdateUserRoleRequestDto
{
    [Required(ErrorMessage = "Vui lòng chọn vai trò mới.")]
    public string Role { get; set; } = string.Empty;
}

public class UpdateUserStatusRequestDto
{
    [Required(ErrorMessage = "Vui lòng chọn trạng thái tài khoản.")]
    public string Status { get; set; } = string.Empty;
}
