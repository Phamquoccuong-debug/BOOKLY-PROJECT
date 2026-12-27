namespace BOOKLY.Api.DTOs.Books;

/// <summary>
/// Administrative representation of a book for Staff and Admin management portals.
/// </summary>
public class BookManagementDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? ISBN { get; set; }
    public string? Description { get; set; }
    public long Price { get; set; }
    public int CategoryId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public int? PublisherId { get; set; }
    public string? PublisherName { get; set; }
    public List<int> AuthorIds { get; set; } = new();
    public List<AuthorSummaryDto> Authors { get; set; } = new();
    public string? CoverImageUrl { get; set; }
    public short? PublicationYear { get; set; }
    public int? Pages { get; set; }
    public string Status { get; set; } = string.Empty;
    public int QuantityOnHand { get; set; }
    public int QuantityReserved { get; set; }
    public int AvailableStock { get; set; }
    public bool HasPreview { get; set; }
    public int PreviewPageCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
