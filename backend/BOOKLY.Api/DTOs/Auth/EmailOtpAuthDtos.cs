using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Auth;

public class SendEmailOtpDto
{
    [Required(ErrorMessage = "Vui lòng nhập địa chỉ email.")]
    [EmailAddress(ErrorMessage = "Địa chỉ email không đúng định dạng.")]
    [StringLength(256, ErrorMessage = "Email tối đa 256 ký tự.")]
    public string Email { get; set; } = string.Empty;
}

public class ResetPasswordWithOtpDto
{
    [Required(ErrorMessage = "Vui lòng nhập địa chỉ email.")]
    [EmailAddress(ErrorMessage = "Địa chỉ email không đúng định dạng.")]
    [StringLength(256, ErrorMessage = "Email tối đa 256 ký tự.")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng nhập mã xác thực OTP 6 chữ số.")]
    [RegularExpression(@"^\d{6}$", ErrorMessage = "Mã xác thực OTP phải gồm đúng 6 chữ số.")]
    public string OtpCode { get; set; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng nhập mật khẩu mới.")]
    [StringLength(100, MinimumLength = 8, ErrorMessage = "Mật khẩu mới phải có độ dài tối thiểu 8 ký tự.")]
    [RegularExpression(@"^(?=.*[a-z])(?=.*\d).+$", ErrorMessage = "Mật khẩu mới phải chứa ít nhất 1 chữ cái thường và 1 chữ số.")]
    public string NewPassword { get; set; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng xác nhận mật khẩu mới.")]
    [Compare(nameof(NewPassword), ErrorMessage = "Mật khẩu xác nhận không khớp với mật khẩu mới.")]
    public string ConfirmPassword { get; set; } = string.Empty;
}
