using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Cart;

/// <summary>
/// Request payload for updating the quantity of an existing cart item.
/// </summary>
public class UpdateCartItemDto
{
    [Required(ErrorMessage = "Số lượng là bắt buộc.")]
    [Range(1, int.MaxValue, ErrorMessage = "Số lượng phải là số nguyên dương.")]
    public int Quantity { get; set; }
}
