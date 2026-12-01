namespace BOOKLY.Api.Entities;

public class InventoryLog
{
    public long Id { get; set; }
    public int BookId { get; set; }
    public int ChangeQty { get; set; }
    public int QuantityOnHandChange { get; set; } = 0;
    public int QuantityReservedChange { get; set; } = 0;
    public string Reason { get; set; } = string.Empty;
    public long? OrderId { get; set; }
    public int? CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public virtual Book Book { get; set; } = null!;
    public virtual ApplicationUser? Creator { get; set; }
}
