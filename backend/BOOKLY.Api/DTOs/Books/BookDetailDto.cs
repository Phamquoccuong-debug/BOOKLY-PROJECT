namespace BOOKLY.Api.DTOs.Books;

/// <summary>
/// Public storefront representation of a book's full details.
/// Excludes administrative fields such as Status.
/// </summary>
public class BookDetailDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? ISBN { get; set; }
    public string? Description { get; set; }
    public long Price { get; set; }
    public string? CoverImageUrl { get; set; }
    public short? PublicationYear { get; set; }
    public int? Pages { get; set; }
    public int CategoryId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public string CategorySlug { get; set; } = string.Empty;
    public int? PublisherId { get; set; }
    public string? PublisherName { get; set; }
    public List<AuthorSummaryDto> Authors { get; set; } = new();
    public int AvailableStock { get; set; }
    public int ReviewCount { get; set; }
    public double? AverageRating { get; set; }
    public long SoldQuantity { get; set; }
    public bool HasPreview { get; set; }
    public int PreviewPageCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
