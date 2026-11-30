using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Categories;

/// <summary>
/// Data transfer object for creating a new category by an Administrator.
/// </summary>
public class CreateCategoryDto
{
    [Required(ErrorMessage = "Tên danh mục là bắt buộc.")]
    [StringLength(150, MinimumLength = 1, ErrorMessage = "Tên danh mục phải từ 1 đến 150 ký tự.")]
    public string Name { get; set; } = string.Empty;

    [StringLength(180, ErrorMessage = "Slug tối đa 180 ký tự.")]
    public string? Slug { get; set; }
}
