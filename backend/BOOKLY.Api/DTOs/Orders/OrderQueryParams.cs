using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Orders;

/// <summary>
/// Query parameters for filtering and paginating a customer's own order history.
/// </summary>
public class OrderQueryParams
{
    [RegularExpression(
        "^(PENDING_PAYMENT|CONFIRMED|PROCESSING|SHIPPING|COMPLETED|CANCELLED)$",
        ErrorMessage = "OrderStatus chỉ chấp nhận: PENDING_PAYMENT, CONFIRMED, PROCESSING, SHIPPING, COMPLETED, CANCELLED.")]
    public string? OrderStatus { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "Page phải lớn hơn hoặc bằng 1.")]
    public int Page { get; set; } = 1;

    [Range(1, 50, ErrorMessage = "PageSize phải từ 1 đến 50.")]
    public int PageSize { get; set; } = 10;
}
