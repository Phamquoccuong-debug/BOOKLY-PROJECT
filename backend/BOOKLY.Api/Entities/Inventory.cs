namespace BOOKLY.Api.Entities;

public class Inventory
{
    public int BookId { get; set; }
    public int QuantityOnHand { get; set; } = 0;
    public int QuantityReserved { get; set; } = 0;
    public int LowStockThreshold { get; set; } = 5;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation property (1-to-1 with Book)
    public virtual Book Book { get; set; } = null!;
}
