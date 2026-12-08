namespace BOOKLY.Api.DTOs.Orders;

/// <summary>
/// Sanitized payment summary exposed in order details.
/// TxnRef and ExpiredAt are populated only when applicable (e.g. VNPAY transactions).
/// Never exposes RawResponse, signature flags, or internal gateway payload details.
/// </summary>
public class PaymentSummaryDto
{
    public long PaymentId { get; set; }
    public string Method { get; set; } = string.Empty;
    public long Amount { get; set; }
    public string Status { get; set; } = string.Empty;
    public bool RequiresReview { get; set; }
    public DateTime? PaidAt { get; set; }
    public string? TxnRef { get; set; }
    public DateTime? ExpiredAt { get; set; }
}
