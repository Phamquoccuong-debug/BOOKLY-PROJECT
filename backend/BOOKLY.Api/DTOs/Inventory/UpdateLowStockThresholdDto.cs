using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Inventory;

/// <summary>
/// Request payload for updating a book's low-stock warning threshold.
/// </summary>
public class UpdateLowStockThresholdDto
{
    [Required(ErrorMessage = "Ngưỡng cảnh báo tồn kho thấp là bắt buộc.")]
    [Range(0, int.MaxValue, ErrorMessage = "Ngưỡng cảnh báo tồn kho thấp phải lớn hơn hoặc bằng 0.")]
    public int LowStockThreshold { get; set; }
}
