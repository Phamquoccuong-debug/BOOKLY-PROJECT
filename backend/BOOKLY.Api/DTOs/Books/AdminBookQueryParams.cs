using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Books;

/// <summary>
/// Query parameters for administrative book management listing and pagination.
/// </summary>
public class AdminBookQueryParams
{
    public string? Search { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "CategoryId phải là số nguyên dương.")]
    public int? CategoryId { get; set; }

    [RegularExpression("^(ACTIVE|HIDDEN)$", ErrorMessage = "Status chỉ chấp nhận 'ACTIVE' hoặc 'HIDDEN'.")]
    public string? Status { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "Page phải lớn hơn hoặc bằng 1.")]
    public int Page { get; set; } = 1;

    [Range(1, 50, ErrorMessage = "PageSize phải từ 1 đến 50.")]
    public int PageSize { get; set; } = 12;
}
