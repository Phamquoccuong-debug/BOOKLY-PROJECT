namespace BOOKLY.Api.Entities;

public class OrderItem
{
    public long Id { get; set; }
    public long OrderId { get; set; }
    public int BookId { get; set; }
    public string BookTitleSnapshot { get; set; } = string.Empty;
    public long UnitPrice { get; set; }
    public int Quantity { get; set; }
    public long LineTotal { get; set; }

    // Navigation properties
    public virtual Order Order { get; set; } = null!;
    public virtual Book Book { get; set; } = null!;
}
