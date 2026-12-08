namespace BOOKLY.Api.DTOs.Orders;

/// <summary>
/// Compact order summary used for paginated Customer and Staff/Admin order listings.
/// </summary>
public class OrderSummaryDto
{
    public long Id { get; set; }
    public string OrderCode { get; set; } = string.Empty;
    public string ReceiverName { get; set; } = string.Empty;
    public string ReceiverPhone { get; set; } = string.Empty;
    public string OrderStatus { get; set; } = string.Empty;
    public string PaymentStatus { get; set; } = string.Empty;
    public string PaymentMethod { get; set; } = string.Empty;
    public int TotalItems { get; set; }
    public long Subtotal { get; set; }
    public long ShippingFee { get; set; }
    public long DiscountAmount { get; set; }
    public long TotalAmount { get; set; }
    public bool RequiresReview { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public DateTime? PaidAt { get; set; }
    public DateTime CreatedAt { get; set; }
}
