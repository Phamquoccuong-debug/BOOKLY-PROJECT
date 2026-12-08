namespace BOOKLY.Api.DTOs.Orders;

/// <summary>
/// Immutable snapshot representation of an individual order line item.
/// </summary>
public class OrderItemDto
{
    public long Id { get; set; }
    public int BookId { get; set; }
    public string BookTitleSnapshot { get; set; } = string.Empty;
    public long UnitPrice { get; set; }
    public int Quantity { get; set; }
    public long LineTotal { get; set; }
}
