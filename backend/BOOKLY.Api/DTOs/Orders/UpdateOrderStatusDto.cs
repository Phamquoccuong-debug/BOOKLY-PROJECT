using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Orders;

/// <summary>
/// Staff/Admin request payload for advancing an order along the server-enforced state machine.
/// Does not allow arbitrary OrderStatus values (e.g. PENDING_PAYMENT or CONFIRMED) or direct PaymentStatus overrides.
/// </summary>
public class UpdateOrderStatusDto
{
    [Required(ErrorMessage = "Trạng thái đơn hàng đích là bắt buộc.")]
    [RegularExpression(
        "^(PROCESSING|SHIPPING|COMPLETED|CANCELLED)$",
        ErrorMessage = "Trạng thái đích chỉ chấp nhận: PROCESSING, SHIPPING, COMPLETED, CANCELLED.")]
    public string TargetStatus { get; set; } = string.Empty;
}
