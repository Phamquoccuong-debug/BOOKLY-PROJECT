using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Orders;

/// <summary>
/// Sandbox/Mock-only request payload for simulating a VNPAY payment outcome in non-production flows.
/// Intentionally minimal and NOT designed as a production VNPAY IPN callback contract.
/// Order/payment amounts and ownership are always verified server-side.
/// </summary>
public class MockVnpayCallbackDto
{
    [Required(ErrorMessage = "Mã giao dịch thanh toán (TxnRef) là bắt buộc.")]
    [StringLength(100, MinimumLength = 1, ErrorMessage = "Mã giao dịch thanh toán không được vượt quá 100 ký tự.")]
    public string TxnRef { get; set; } = string.Empty;

    [Required(ErrorMessage = "Kết quả thanh toán mô phỏng là bắt buộc.")]
    [RegularExpression("^(PAID|FAILED)$", ErrorMessage = "Kết quả thanh toán mô phỏng chỉ chấp nhận PAID hoặc FAILED.")]
    public string Outcome { get; set; } = string.Empty;
}
