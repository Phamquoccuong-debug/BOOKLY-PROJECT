namespace BOOKLY.Api.Entities;

public class BookPreviewPage
{
    public int Id { get; set; }
    public int BookId { get; set; }
    public int PageNumber { get; set; }
    public string? Title { get; set; }
    public string? Content { get; set; }
    public string? ImageUrl { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public virtual Book Book { get; set; } = null!;
}
