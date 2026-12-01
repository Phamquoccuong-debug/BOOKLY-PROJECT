using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Inventory;

/// <summary>
/// Request payload for controlled stocktake adjustment by specifying the actual physical count (Reason = ADJUST).
/// </summary>
public class AdjustInventoryDto
{
    [Required(ErrorMessage = "Số lượng thực tế sau kiểm kê là bắt buộc.")]
    [Range(0, int.MaxValue, ErrorMessage = "Số lượng thực tế phải lớn hơn hoặc bằng 0.")]
    public int NewQuantityOnHand { get; set; }
}
