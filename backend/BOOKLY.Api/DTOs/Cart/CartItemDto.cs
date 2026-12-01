namespace BOOKLY.Api.DTOs.Cart;

/// <summary>
/// Read-only projection of a single line item inside the authenticated customer's shopping cart.
/// UnitPrice and AvailableStock reflect live catalog/inventory values from the database.
/// </summary>
public class CartItemDto
{
    public int BookId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? ISBN { get; set; }
    public string? CoverImageUrl { get; set; }
    public long UnitPrice { get; set; }
    public int Quantity { get; set; }
    public long LineTotal { get; set; }
    public int AvailableStock { get; set; }
    public string BookStatus { get; set; } = string.Empty;
    public bool IsAvailable { get; set; }
}
