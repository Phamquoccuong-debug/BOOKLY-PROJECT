using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Categories;

/// <summary>
/// Data transfer object for updating basic category details by an Administrator.
/// </summary>
public class UpdateCategoryDto
{
    [Required(ErrorMessage = "Tên danh mục là bắt buộc.")]
    [StringLength(150, MinimumLength = 1, ErrorMessage = "Tên danh mục phải từ 1 đến 150 ký tự.")]
    public string Name { get; set; } = string.Empty;

    [Required(ErrorMessage = "Slug là bắt buộc khi cập nhật.")]
    [StringLength(180, MinimumLength = 1, ErrorMessage = "Slug tối đa 180 ký tự.")]
    public string Slug { get; set; } = string.Empty;
}
