using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Categories;

/// <summary>
/// Data transfer object for updating category status (active/inactive) by an Administrator.
/// </summary>
public class UpdateCategoryStatusDto
{
    [Required(ErrorMessage = "Trạng thái IsActive là bắt buộc (true hoặc false).")]
    public bool? IsActive { get; set; }
}
