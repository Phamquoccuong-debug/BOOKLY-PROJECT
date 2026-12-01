using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Books;

/// <summary>
/// Data transfer object for toggling book visibility status (Admin only).
/// Only accepts 'ACTIVE' or 'HIDDEN'.
/// </summary>
public class UpdateBookStatusDto
{
    [Required(ErrorMessage = "Trạng thái sách là bắt buộc.")]
    [RegularExpression("^(ACTIVE|HIDDEN)$", ErrorMessage = "Trạng thái chỉ chấp nhận 'ACTIVE' hoặc 'HIDDEN'.")]
    public string Status { get; set; } = string.Empty;
}
