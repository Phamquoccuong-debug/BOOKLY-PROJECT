namespace BOOKLY.Api.Entities;

/// <summary>
/// Payment gateway transaction log entry mapped to dbo.PaymentTransactions.
/// Stores gateway callback references, validation state, and sanitized JSON payload.
/// </summary>
public class PaymentTransaction
{
    public long Id { get; set; }
    public long PaymentId { get; set; }
    public string TxnRef { get; set; } = string.Empty;
    public string Gateway { get; set; } = "VNPAY";
    public long Amount { get; set; }
    public PaymentStatus Status { get; set; } = PaymentStatus.Pending;
    public string? GatewayTxnNo { get; set; }
    public string? BankCode { get; set; }
    public string? ResponseCode { get; set; }
    public bool? IsSignatureValid { get; set; }
    public string? RawResponse { get; set; }
    public DateTime? ExpiredAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation property
    public virtual Payment Payment { get; set; } = null!;
}
