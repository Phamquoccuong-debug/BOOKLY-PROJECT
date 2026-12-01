using System.ComponentModel.DataAnnotations;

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
    [Range(1, int.MaxValue, ErrorMessage = "Số lượng phải là số nguyên dương.")]
    public int Quantity { get; set; } = 1;
}
