namespace BOOKLY.Api.Entities;

public class OrderItem
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public int BookId { get; set; }
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; }
    public string BookTitleSnapshot { get; set; } = string.Empty;

    // Navigation properties
    public virtual Order Order { get; set; } = null!;
    public virtual Book Book { get; set; } = null!;
}
