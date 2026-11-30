namespace BOOKLY.Api.Entities;

public class CartItem
{
    public long Id { get; set; }
    public long CartId { get; set; }
    public int BookId { get; set; }
    public int Quantity { get; set; } = 1;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public virtual Cart Cart { get; set; } = null!;
    public virtual Book Book { get; set; } = null!;
}
