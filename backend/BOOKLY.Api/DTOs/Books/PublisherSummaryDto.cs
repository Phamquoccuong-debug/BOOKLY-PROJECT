namespace BOOKLY.Api.DTOs.Books;

/// <summary>
/// Summary representation of a publisher for book selection and display.
/// </summary>
public class PublisherSummaryDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
}
