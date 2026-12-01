using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Inventory;

/// <summary>
/// Query parameters for filtering and paginating warehouse inventory listings.
/// </summary>
public class InventoryQueryParams
{
    public string? Search { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "CategoryId phải là số nguyên dương.")]
    public int? CategoryId { get; set; }

    [RegularExpression("^(all|in_stock|low_stock|out_of_stock)$", ErrorMessage = "stockStatus chỉ chấp nhận: all, in_stock, low_stock, out_of_stock.")]
    public string? StockStatus { get; set; } = "all";

    [Range(1, int.MaxValue, ErrorMessage = "Page phải lớn hơn hoặc bằng 1.")]
    public int Page { get; set; } = 1;

    [Range(1, 50, ErrorMessage = "PageSize phải từ 1 đến 50.")]
    public int PageSize { get; set; } = 12;
}
