namespace BOOKLY.Api.DTOs.Categories;

/// <summary>
/// Data transfer object for comprehensive category management in the administration portal.
/// </summary>
public class CategoryManagementDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
    public int BooksCount { get; set; }
}
