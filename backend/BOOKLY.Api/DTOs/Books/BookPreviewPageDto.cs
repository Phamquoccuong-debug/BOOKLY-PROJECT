using System.ComponentModel.DataAnnotations;

namespace BOOKLY.Api.DTOs.Books;

public class BookPreviewPageDto
{
    public int Id { get; set; }
    public int PageNumber { get; set; }
    public string? Title { get; set; }
    public string? Content { get; set; }
    public string? ImageUrl { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class BookPreviewResponseDto
{
    public int BookId { get; set; }
    public string BookTitle { get; set; } = string.Empty;
    public List<BookPreviewPageDto> Pages { get; set; } = new();
}

public class SaveBookPreviewPageItemDto
{
    [MaxLength(150, ErrorMessage = "Tiêu đề trang đọc thử không được vượt quá 150 ký tự.")]
    public string? Title { get; set; }

    [MaxLength(8000, ErrorMessage = "Nội dung trích đoạn mỗi trang không được vượt quá 8000 ký tự.")]
    public string? Content { get; set; }

    [MaxLength(1000, ErrorMessage = "Đường dẫn ảnh trang đọc thử không được vượt quá 1000 ký tự.")]
    public string? ImageUrl { get; set; }
}

public class SaveBookPreviewPagesDto
{
    public List<SaveBookPreviewPageItemDto> Pages { get; set; } = new();
}
