using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using BOOKLY.Api.Constants;
using BOOKLY.Api.Data;
using BOOKLY.Api.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BOOKLY.Api.Controllers;

[ApiController]
public sealed class BookReviewsController(ApplicationDbContext db) : ControllerBase
{
    private int UserId => int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : 0;
    private Task<bool> ActiveBook(int bookId, CancellationToken ct) =>
        db.Books.AnyAsync(b => b.Id == bookId && b.Status == "ACTIVE" && b.Category.IsActive, ct);
    private Task<bool> HasPurchased(int userId, int bookId, CancellationToken ct) =>
        db.OrderItems.AnyAsync(i => i.BookId == bookId && i.Order.UserId == userId
            && i.Order.OrderStatus == OrderStatus.Completed && i.Order.PaymentStatus == PaymentStatus.Paid, ct);

    public sealed record ReviewInput([Range(1, 5)] int Rating, [StringLength(1000)] string? Comment);

    [HttpGet("api/books/{bookId:int}/reviews")]
    [AllowAnonymous]
    public async Task<IActionResult> List(int bookId, [FromQuery, Range(1, 1000000)] int page = 1,
        [FromQuery, Range(1, 50)] int pageSize = 10, CancellationToken ct = default)
    {
        if (!await ActiveBook(bookId, ct)) return NotFound();
        var query = db.BookReviews.AsNoTracking().Where(x => x.BookId == bookId);
        var totalCount = await query.CountAsync(ct);
        var averageRating = await query.Select(x => (double?)x.Rating).AverageAsync(ct);
        var items = await query.OrderByDescending(x => x.UpdatedAt).ThenBy(x => x.UserId)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(x => new { x.Rating, x.Comment, x.CreatedAt, x.UpdatedAt, verifiedPurchase = true })
            .ToListAsync(ct);
        return Ok(new { items, totalCount, averageRating, page, pageSize,
            totalPages = (int)Math.Ceiling(totalCount / (double)pageSize) });
    }

    [HttpGet("api/account/reviews/{bookId:int}")]
    [Authorize(Policy = AppPolicies.RequireCustomer)]
    public async Task<IActionResult> Own(int bookId, CancellationToken ct)
    {
        var userId = UserId;
        if (userId <= 0) return Unauthorized();
        if (!await ActiveBook(bookId, ct)) return NotFound();
        var eligible = await HasPurchased(userId, bookId, ct);
        var review = await db.BookReviews.AsNoTracking().Where(x => x.UserId == userId && x.BookId == bookId)
            .Select(x => new { x.Rating, x.Comment }).SingleOrDefaultAsync(ct);
        return Ok(new { eligible, review });
    }

    [HttpPut("api/account/reviews/{bookId:int}")]
    [Authorize(Policy = AppPolicies.RequireCustomer)]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Save(int bookId, ReviewInput input, CancellationToken ct)
    {
        var userId = UserId;
        if (userId <= 0) return Unauthorized();
        if (!await ActiveBook(bookId, ct)) return NotFound();
        if (!await HasPurchased(userId, bookId, ct))
            return StatusCode(403, new { message = "Chỉ khách hàng đã nhận và thanh toán sách mới được đánh giá." });

        var review = await db.BookReviews.SingleOrDefaultAsync(x => x.UserId == userId && x.BookId == bookId, ct);
        if (review is null)
        {
            review = new BookReview { UserId = userId, BookId = bookId };
            db.BookReviews.Add(review);
        }
        review.Rating = input.Rating;
        review.Comment = (input.Comment ?? "").Trim();
        review.UpdatedAt = DateTime.UtcNow;
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException) { return Conflict(new { message = "Không thể lưu đánh giá lúc này, vui lòng thử lại." }); }
        return NoContent();
    }

    [HttpDelete("api/account/reviews/{bookId:int}")]
    [Authorize(Policy = AppPolicies.RequireCustomer)]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Delete(int bookId, CancellationToken ct)
    {
        var userId = UserId;
        if (userId <= 0) return Unauthorized();
        await db.BookReviews.Where(x => x.UserId == userId && x.BookId == bookId).ExecuteDeleteAsync(ct);
        return NoContent();
    }
}
