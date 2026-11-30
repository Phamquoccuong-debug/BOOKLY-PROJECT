namespace BOOKLY.Api.DTOs.Categories;

/// <summary>
/// Data transfer object for public category information displayed on the storefront.
/// </summary>
public class CategoryResponseDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
}
