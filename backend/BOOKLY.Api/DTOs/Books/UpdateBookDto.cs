using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Books;

/// <summary>
/// Data transfer object for full book updates including Price and CategoryId (Admin only).
/// </summary>
public class UpdateBookDto
{
    [Required(ErrorMessage = "Tên sách là bắt buộc.")]
    [StringLength(255, MinimumLength = 1, ErrorMessage = "Tên sách phải từ 1 đến 255 ký tự.")]
    public string Title { get; set; } = string.Empty;

    [StringLength(20, ErrorMessage = "ISBN tối đa 20 ký tự.")]
    public string? ISBN { get; set; }

    public string? Description { get; set; }

    [Range(0, long.MaxValue, ErrorMessage = "Giá bán phải lớn hơn hoặc bằng 0.")]
    public long Price { get; set; }

    [Required(ErrorMessage = "Danh mục là bắt buộc.")]
    [Range(1, int.MaxValue, ErrorMessage = "CategoryId phải là số nguyên dương.")]
    public int CategoryId { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "PublisherId phải là số nguyên dương.")]
    public int? PublisherId { get; set; }

    [StringLength(150, ErrorMessage = "Tên nhà xuất bản tối đa 150 ký tự.")]
    public string? PublisherName { get; set; }

    public List<int>? AuthorIds { get; set; }

    public List<string>? AuthorNames { get; set; }

    [StringLength(1000, ErrorMessage = "Đường dẫn ảnh bìa tối đa 1000 ký tự.")]
    public string? CoverImageUrl { get; set; }

    [Range((short)1000, (short)2100, ErrorMessage = "Năm xuất bản phải từ 1000 đến 2100.")]
    public short? PublicationYear { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "Số trang phải lớn hơn 0.")]
    public int? Pages { get; set; }
}
