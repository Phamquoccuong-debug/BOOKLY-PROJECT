namespace BOOKLY.Api.DTOs.Orders;

/// <summary>
/// Full order detail payload containing shipping address, amounts, status timestamps, line items, and sanitized payment summary.
/// </summary>
public class OrderDetailDto
{
    public long Id { get; set; }
    public string OrderCode { get; set; } = string.Empty;
    public string ReceiverName { get; set; } = string.Empty;
    public string ReceiverPhone { get; set; } = string.Empty;
    public string Province { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public string Ward { get; set; } = string.Empty;
    public string AddressLine { get; set; } = string.Empty;
    public long Subtotal { get; set; }
    public long ShippingFee { get; set; }
    public long DiscountAmount { get; set; }
    public long TotalAmount { get; set; }
    public string OrderStatus { get; set; } = string.Empty;
    public string PaymentStatus { get; set; } = string.Empty;
    public DateTime? ExpiresAt { get; set; }
    public DateTime? PaidAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public List<OrderItemDto> Items { get; set; } = new();
    public PaymentSummaryDto Payment { get; set; } = null!;
}
