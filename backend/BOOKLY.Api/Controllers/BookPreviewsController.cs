using BOOKLY.Api.Constants;
using BOOKLY.Api.Data;
using BOOKLY.Api.DTOs.Books;
using BOOKLY.Api.Entities;
using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BOOKLY.Api.Controllers;

/// <summary>
/// Manages sample preview pages (1 to 5 pages of images or text excerpts) for each book.
/// </summary>
[ApiController]
public class BookPreviewsController : ControllerBase
{
    private const int MaxPreviewPages = 5;
    private readonly ApplicationDbContext _context;

    public BookPreviewsController(ApplicationDbContext context)
    {
        _context = context;
    }

    /// <summary>
    /// Public endpoint returning preview pages for an active book in an active category.
    /// </summary>
    [HttpGet("api/books/{bookId:int}/preview")]
    [AllowAnonymous]
    public async Task<IActionResult> GetPublicPreview(
        int bookId,
        CancellationToken cancellationToken)
    {
        var book = await _context.Books
            .AsNoTracking()
            .Where(b => b.Id == bookId && b.Status == "ACTIVE" && b.Category.IsActive)
            .Select(b => new { b.Id, b.Title })
            .FirstOrDefaultAsync(cancellationToken);

        if (book is null)
        {
            return NotFound(new { message = $"Không tìm thấy sách đang hoạt động với ID {bookId}." });
        }

        var pages = await _context.BookPreviewPages
            .AsNoTracking()
            .Where(p => p.BookId == bookId)
            .OrderBy(p => p.PageNumber)
            .Select(p => new BookPreviewPageDto
            {
                Id = p.Id,
                PageNumber = p.PageNumber,
                Title = p.Title,
                Content = p.Content,
                ImageUrl = p.ImageUrl,
                UpdatedAt = p.UpdatedAt
            })
            .ToListAsync(cancellationToken);

        return Ok(new BookPreviewResponseDto
        {
            BookId = book.Id,
            BookTitle = book.Title,
            Pages = pages
        });
    }

    /// <summary>
    /// Staff and Admin endpoint returning preview pages for any book regardless of visibility status.
    /// </summary>
    [HttpGet("api/admin/books/{bookId:int}/preview")]
    [Authorize(Policy = AppPolicies.RequireStaffOrAdmin)]
    public async Task<IActionResult> GetAdminPreview(
        int bookId,
        CancellationToken cancellationToken)
    {
        var book = await _context.Books
            .AsNoTracking()
            .Where(b => b.Id == bookId)
            .Select(b => new { b.Id, b.Title })
            .FirstOrDefaultAsync(cancellationToken);

        if (book is null)
        {
            return NotFound(new { message = $"Không tìm thấy sách với ID {bookId}." });
        }

        var pages = await _context.BookPreviewPages
            .AsNoTracking()
            .Where(p => p.BookId == bookId)
            .OrderBy(p => p.PageNumber)
            .Select(p => new BookPreviewPageDto
            {
                Id = p.Id,
                PageNumber = p.PageNumber,
                Title = p.Title,
                Content = p.Content,
                ImageUrl = p.ImageUrl,
                UpdatedAt = p.UpdatedAt
            })
            .ToListAsync(cancellationToken);

        return Ok(new BookPreviewResponseDto
        {
            BookId = book.Id,
            BookTitle = book.Title,
            Pages = pages
        });
    }

    /// <summary>
    /// Replaces all preview pages (0 to 5 pages) for a book atomically.
    /// Each page must include either an image URL or text excerpt content.
    /// </summary>
    [HttpPut("api/admin/books/{bookId:int}/preview")]
    [Authorize(Policy = AppPolicies.RequireStaffOrAdmin)]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> SavePreviewPages(
        int bookId,
        [FromBody] SaveBookPreviewPagesDto? dto,
        CancellationToken cancellationToken)
    {
        if (dto is null)
        {
            return BadRequest(new { message = "Dữ liệu trang đọc thử không hợp lệ." });
        }

        var incomingPages = dto.Pages ?? new List<SaveBookPreviewPageItemDto>();
        if (incomingPages.Count > MaxPreviewPages)
        {
            return BadRequest(new
            {
                message = $"Mỗi cuốn sách chỉ hỗ trợ tối đa {MaxPreviewPages} trang đọc thử."
            });
        }

        var normalizedPages = new List<(string? Title, string? Content, string? ImageUrl)>();
        for (var i = 0; i < incomingPages.Count; i++)
        {
            var item = incomingPages[i];
            var title = string.IsNullOrWhiteSpace(item.Title) ? null : item.Title.Trim();
            var content = string.IsNullOrWhiteSpace(item.Content) ? null : item.Content.Trim();
            var imageUrl = string.IsNullOrWhiteSpace(item.ImageUrl) ? null : item.ImageUrl.Trim();

            if (content is null && imageUrl is null)
            {
                return BadRequest(new
                {
                    message = $"Trang đọc thử số {i + 1} phải có ít nhất nội dung trích đoạn hoặc ảnh trang sách."
                });
            }

            if (title is not null && title.Length > 150)
            {
                return BadRequest(new
                {
                    message = $"Tiêu đề trang số {i + 1} không được vượt quá 150 ký tự."
                });
            }

            if (content is not null && content.Length > 8000)
            {
                return BadRequest(new
                {
                    message = $"Nội dung trích đoạn trang số {i + 1} không được vượt quá 8000 ký tự."
                });
            }

            if (imageUrl is not null)
            {
                if (imageUrl.Length > 1000 || !ImageUploadValidator.IsSafeMediaUrl(imageUrl))
                {
                    return BadRequest(new
                    {
                        message = $"Đường dẫn ảnh của trang số {i + 1} không hợp lệ."
                    });
                }
            }

            normalizedPages.Add((title, content, imageUrl));
        }

        var book = await _context.Books
            .FirstOrDefaultAsync(b => b.Id == bookId, cancellationToken);

        if (book is null)
        {
            return NotFound(new { message = $"Không tìm thấy sách với ID {bookId}." });
        }

        var now = DateTime.UtcNow;
        var existingPages = await _context.BookPreviewPages
            .Where(p => p.BookId == bookId)
            .ToListAsync(cancellationToken);

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            if (existingPages.Count > 0)
            {
                _context.BookPreviewPages.RemoveRange(existingPages);
                await _context.SaveChangesAsync(cancellationToken);
            }

            var createdEntities = new List<BookPreviewPage>(normalizedPages.Count);
            for (var i = 0; i < normalizedPages.Count; i++)
            {
                var (title, content, imageUrl) = normalizedPages[i];
                createdEntities.Add(new BookPreviewPage
                {
                    BookId = bookId,
                    PageNumber = i + 1,
                    Title = title,
                    Content = content,
                    ImageUrl = imageUrl,
                    CreatedAt = now,
                    UpdatedAt = now
                });
            }

            if (createdEntities.Count > 0)
            {
                _context.BookPreviewPages.AddRange(createdEntities);
            }

            book.UpdatedAt = now;
            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            var response = new BookPreviewResponseDto
            {
                BookId = book.Id,
                BookTitle = book.Title,
                Pages = createdEntities
                    .OrderBy(p => p.PageNumber)
                    .Select(p => new BookPreviewPageDto
                    {
                        Id = p.Id,
                        PageNumber = p.PageNumber,
                        Title = p.Title,
                        Content = p.Content,
                        ImageUrl = p.ImageUrl,
                        UpdatedAt = p.UpdatedAt
                    })
                    .ToList()
            };

            return Ok(response);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }
    }
}
