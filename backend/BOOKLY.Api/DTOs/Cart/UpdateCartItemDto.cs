using System.ComponentModel.DataAnnotations;
using BOOKLY.Api.Services;

namespace BOOKLY.Api.DTOs.Cart;

/// <summary>
/// Request payload for updating the quantity of an existing cart item.
/// </summary>
public class UpdateCartItemDto
{
    [Required(ErrorMessage = "Số lượng là bắt buộc.")]
    [Range(1, ICartService.MaxQuantityPerCartItem, ErrorMessage = "Số lượng mỗi sản phẩm trong giỏ phải từ 1 đến 999.")]
    public int Quantity { get; set; }
}
