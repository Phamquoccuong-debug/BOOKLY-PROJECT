namespace BOOKLY.Api.DTOs.Cart;

/// <summary>
/// Read-only projection of the authenticated customer's shopping cart.
/// </summary>
public class CartDto
{
    public List<CartItemDto> Items { get; set; } = new();
    public int TotalQuantity { get; set; }
    public long Subtotal { get; set; }
}
