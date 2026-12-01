using System.ComponentModel.DataAnnotations;
using BOOKLY.Api.Services;

namespace BOOKLY.Api.DTOs.Cart;

/// <summary>
/// Request payload for adding a book to the customer's shopping cart.
/// </summary>
public class AddCartItemDto
{
    [Required(ErrorMessage = "BookId là bắt buộc.")]
    [Range(1, int.MaxValue, ErrorMessage = "BookId phải là số nguyên dương.")]
    public int BookId { get; set; }

    [Required(ErrorMessage = "Số lượng là bắt buộc.")]
    [Range(1, ICartService.MaxQuantityPerCartItem, ErrorMessage = "Số lượng mỗi sản phẩm trong giỏ phải từ 1 đến 999.")]
    public int Quantity { get; set; } = 1;
}
