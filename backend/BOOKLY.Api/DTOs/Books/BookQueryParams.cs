using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Books;

/// <summary>
/// Query parameters for public storefront book listing, searching, filtering, sorting, and pagination.
/// </summary>
public class BookQueryParams
{
    public string? Search { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "CategoryId phải là số nguyên dương.")]
    public int? CategoryId { get; set; }

    public string? CategorySlug { get; set; }

    [RegularExpression("^(newest|title_asc|price_asc|price_desc|best_selling)$", ErrorMessage = "Sort chỉ chấp nhận: newest, title_asc, price_asc, price_desc, best_selling.")]
    public string? Sort { get; set; } = "newest";

    [Range(1, int.MaxValue, ErrorMessage = "Page phải lớn hơn hoặc bằng 1.")]
    public int Page { get; set; } = 1;

    [Range(1, 50, ErrorMessage = "PageSize phải từ 1 đến 50.")]
    public int PageSize { get; set; } = 12;
}
