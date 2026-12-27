namespace BOOKLY.Api.Entities;

public class Book
{
    public int Id { get; set; }
    public int CategoryId { get; set; }
    public int? PublisherId { get; set; }
    public string? ISBN { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public long Price { get; set; }
    public string? CoverImageUrl { get; set; }
    public short? PublicationYear { get; set; }
    public int? Pages { get; set; }
    public string Status { get; set; } = "ACTIVE";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public virtual Category Category { get; set; } = null!;
    public virtual Publisher? Publisher { get; set; }
    public virtual Inventory? Inventory { get; set; }
    public virtual ICollection<BookAuthor> BookAuthors { get; set; } = new List<BookAuthor>();
    public virtual ICollection<InventoryLog> InventoryLogs { get; set; } = new List<InventoryLog>();
    public virtual ICollection<CartItem> CartItems { get; set; } = new List<CartItem>();
    public virtual ICollection<OrderItem> OrderItems { get; set; } = new List<OrderItem>();
    public virtual ICollection<BookPreviewPage> PreviewPages { get; set; } = new List<BookPreviewPage>();
}
