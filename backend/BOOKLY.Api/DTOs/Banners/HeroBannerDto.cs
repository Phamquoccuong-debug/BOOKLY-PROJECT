using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Banners;

public class HeroBannerDto
{
    public int Id { get; set; }
    public string? Eyebrow { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Subtitle { get; set; }
    public string ImageUrl { get; set; } = string.Empty;
    public string? CtaLabel { get; set; }
    public string? CtaLink { get; set; }
    public int DisplayOrder { get; set; }
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class SaveHeroBannerDto
{
    [MaxLength(120, ErrorMessage = "Nhãn phụ (Eyebrow) không được vượt quá 120 ký tự.")]
    public string? Eyebrow { get; set; }

    [Required(ErrorMessage = "Tiêu đề banner không được để trống.")]
    [MaxLength(200, ErrorMessage = "Tiêu đề banner không được vượt quá 200 ký tự.")]
    public string Title { get; set; } = string.Empty;

    [MaxLength(400, ErrorMessage = "Mô tả ngắn không được vượt quá 400 ký tự.")]
    public string? Subtitle { get; set; }

    [Required(ErrorMessage = "Vui lòng chọn hoặc nhập ảnh banner.")]
    [MaxLength(1000, ErrorMessage = "Đường dẫn ảnh không được vượt quá 1000 ký tự.")]
    public string ImageUrl { get; set; } = string.Empty;

    [MaxLength(80, ErrorMessage = "Nhãn nút hành động không được vượt quá 80 ký tự.")]
    public string? CtaLabel { get; set; }

    [MaxLength(300, ErrorMessage = "Đường dẫn nút hành động không được vượt quá 300 ký tự.")]
    public string? CtaLink { get; set; }

    [Range(0, 999, ErrorMessage = "Thứ tự hiển thị phải từ 0 đến 999.")]
    public int DisplayOrder { get; set; }

    public bool IsActive { get; set; } = true;
}

public class UpdateHeroBannerStatusDto
{
    public bool IsActive { get; set; }
}
