namespace BOOKLY.Api.DTOs.Books;

/// <summary>
/// Public storefront representation of a book in catalog listings.
/// Excludes administrative fields such as Status.
/// </summary>
public class BookListItemDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public long Price { get; set; }
    public string? CoverImageUrl { get; set; }
    public int CategoryId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public string CategorySlug { get; set; } = string.Empty;
    public List<string> Authors { get; set; } = new();
    public int AvailableStock { get; set; }
    public int ReviewCount { get; set; }
    public double? AverageRating { get; set; }
    public long SoldQuantity { get; set; }
}
