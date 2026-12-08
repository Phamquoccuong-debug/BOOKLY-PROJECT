namespace BOOKLY.Api.Entities;

public class Payment
{
    public long Id { get; set; }
    public long OrderId { get; set; }
    public PaymentMethod Method { get; set; } = PaymentMethod.Vnpay;
    public long Amount { get; set; }
    public PaymentStatus Status { get; set; } = PaymentStatus.Pending;
    public bool RequiresReview { get; set; } = false;
    public DateTime? PaidAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public virtual Order Order { get; set; } = null!;
    public virtual ICollection<PaymentTransaction> Transactions { get; set; } = new List<PaymentTransaction>();
}
