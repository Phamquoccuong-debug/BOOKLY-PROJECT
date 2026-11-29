namespace BOOKLY.Api.Entities;

public class CartItem
{
    public int Id { get; set; }
    public int CartId { get; set; }
    public int BookId { get; set; }
    public int Quantity { get; set; }

    // Navigation properties
    public virtual Cart Cart { get; set; } = null!;
    public virtual Book Book { get; set; } = null!;
}
