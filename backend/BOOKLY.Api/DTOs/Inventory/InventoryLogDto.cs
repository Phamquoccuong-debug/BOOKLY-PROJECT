namespace BOOKLY.Api.DTOs.Inventory;

/// <summary>
/// Read-only projection of an inventory transaction log entry.
/// </summary>
public class InventoryLogDto
{
    public long Id { get; set; }
    public int BookId { get; set; }
    public int ChangeQty { get; set; }
    public int QuantityOnHandChange { get; set; }
    public int QuantityReservedChange { get; set; }
    public string Reason { get; set; } = string.Empty;
    public long? OrderId { get; set; }
    public int? CreatedBy { get; set; }
    public string? CreatedByName { get; set; }
    public string? CreatedByEmail { get; set; }
    public DateTime CreatedAt { get; set; }
}
