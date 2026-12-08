namespace BOOKLY.Api.DTOs.Settings;

/// <summary>
/// Read-only representation of the system-wide default shipping fee setting (VND).
/// </summary>
public class ShippingFeeDto
{
    public string Key { get; set; } = string.Empty;
    public long ShippingFee { get; set; }
    public string? Description { get; set; }
    public DateTime UpdatedAt { get; set; }
}
