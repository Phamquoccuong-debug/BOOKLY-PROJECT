using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Settings;

/// <summary>
/// Admin request payload for updating the system shipping fee (VND).
/// Key, UpdatedBy, and UpdatedAt are strictly controlled by the server.
/// </summary>
public class UpdateShippingFeeDto
{
    [Required(ErrorMessage = "Phí vận chuyển là bắt buộc.")]
    [Range(typeof(long), "0", "9223372036854775807", ErrorMessage = "Phí vận chuyển phải lớn hơn hoặc bằng 0.")]
    public long? ShippingFee { get; set; }
}
