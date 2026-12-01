namespace BOOKLY.Api.DTOs.Books;

/// <summary>
/// Summary representation of an author associated with a book.
/// </summary>
public class AuthorSummaryDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
}
