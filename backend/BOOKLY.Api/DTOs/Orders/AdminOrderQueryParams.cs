using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Orders;

/// <summary>
/// Query parameters for Staff/Admin order management listing, filtering, and pagination.
/// </summary>
public class AdminOrderQueryParams
{
    [StringLength(100, ErrorMessage = "Từ khóa tìm kiếm không được vượt quá 100 ký tự.")]
    public string? Search { get; set; }

    [RegularExpression(
        "^(PENDING_PAYMENT|CONFIRMED|PROCESSING|SHIPPING|COMPLETED|CANCELLED)$",
        ErrorMessage = "OrderStatus chỉ chấp nhận: PENDING_PAYMENT, CONFIRMED, PROCESSING, SHIPPING, COMPLETED, CANCELLED.")]
    public string? OrderStatus { get; set; }

    [RegularExpression(
        "^(PENDING|PAID|FAILED|CANCELLED|EXPIRED)$",
        ErrorMessage = "PaymentStatus chỉ chấp nhận: PENDING, PAID, FAILED, CANCELLED, EXPIRED.")]
    public string? PaymentStatus { get; set; }

    [RegularExpression("^(COD|VNPAY)$", ErrorMessage = "PaymentMethod chỉ chấp nhận: COD, VNPAY.")]
    public string? PaymentMethod { get; set; }

    public bool? RequiresReview { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "Page phải lớn hơn hoặc bằng 1.")]
    public int Page { get; set; } = 1;

    [Range(1, 50, ErrorMessage = "PageSize phải từ 1 đến 50.")]
    public int PageSize { get; set; } = 12;
}
