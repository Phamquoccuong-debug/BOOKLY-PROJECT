namespace BOOKLY.Api.Entities;

/// <summary>
/// System-wide key-value configuration entry (e.g. SHIPPING_FEE).
/// </summary>
public class SystemSetting
{
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int? UpdatedBy { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation property
    public virtual ApplicationUser? Updater { get; set; }
}
