using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Inventory;

/// <summary>
/// Request payload for importing additional stock for a book (Reason = IMPORT).
/// </summary>
public class ImportInventoryDto
{
    [Required(ErrorMessage = "Số lượng nhập kho là bắt buộc.")]
    [Range(1, int.MaxValue, ErrorMessage = "Số lượng nhập kho phải lớn hơn 0.")]
    public int ImportQuantity { get; set; }
}
