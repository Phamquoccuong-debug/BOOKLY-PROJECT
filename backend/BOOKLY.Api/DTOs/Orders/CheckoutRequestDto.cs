using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Orders;

/// <summary>
/// Customer checkout payload containing shipping recipient details and payment method only.
/// UserId, item prices, shipping fee, discount, totals, and order/payment statuses are strictly server-derived.
/// </summary>
public class CheckoutRequestDto
{
    [MaxLength(200)]
    public List<int>? SelectedBookIds { get; set; }

    [Required(ErrorMessage = "Tên người nhận là bắt buộc.")]
    [StringLength(150, MinimumLength = 1, ErrorMessage = "Tên người nhận không được vượt quá 150 ký tự.")]
    public string ReceiverName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Số điện thoại người nhận là bắt buộc.")]
    [StringLength(20, MinimumLength = 8, ErrorMessage = "Số điện thoại người nhận phải từ 8 đến 20 ký tự.")]
    [RegularExpression(@"^[0-9+\-\s]{8,20}$", ErrorMessage = "Số điện thoại người nhận không hợp lệ.")]
    public string ReceiverPhone { get; set; } = string.Empty;

    [Required(ErrorMessage = "Tỉnh/Thành phố là bắt buộc.")]
    [StringLength(100, MinimumLength = 1, ErrorMessage = "Tỉnh/Thành phố không được vượt quá 100 ký tự.")]
    public string Province { get; set; } = string.Empty;

    [Required(ErrorMessage = "Quận/Huyện là bắt buộc.")]
    [StringLength(100, MinimumLength = 1, ErrorMessage = "Quận/Huyện không được vượt quá 100 ký tự.")]
    public string District { get; set; } = string.Empty;

    [Required(ErrorMessage = "Phường/Xã là bắt buộc.")]
    [StringLength(100, MinimumLength = 1, ErrorMessage = "Phường/Xã không được vượt quá 100 ký tự.")]
    public string Ward { get; set; } = string.Empty;

    [Required(ErrorMessage = "Địa chỉ chi tiết là bắt buộc.")]
    [StringLength(255, MinimumLength = 1, ErrorMessage = "Địa chỉ chi tiết không được vượt quá 255 ký tự.")]
    public string AddressLine { get; set; } = string.Empty;

    [Required(ErrorMessage = "Phương thức thanh toán là bắt buộc.")]
    [RegularExpression("^(COD|VNPAY)$", ErrorMessage = "Phương thức thanh toán chỉ chấp nhận COD hoặc VNPAY.")]
    public string PaymentMethod { get; set; } = string.Empty;

    [StringLength(50)]
    public string? PromotionCode { get; set; }
}
