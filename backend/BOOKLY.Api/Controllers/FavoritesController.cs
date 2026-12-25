using System.Security.Claims;
using BOOKLY.Api.Constants;
using BOOKLY.Api.Data;
using BOOKLY.Api.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BOOKLY.Api.Controllers;

[ApiController]
[Route("api/account/favorites")]
[Authorize(Policy = AppPolicies.RequireCustomer)]
public sealed class FavoritesController(ApplicationDbContext db) : ControllerBase
{
    private int UserId => int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : 0;

    [HttpGet]
    public async Task<IActionResult> List(CancellationToken ct)
    {
        var userId = UserId;
        if (userId <= 0) return Unauthorized();
        return Ok(await db.Favorites.AsNoTracking().Where(x => x.UserId == userId)
            .OrderByDescending(x => x.CreatedAt).Select(x => x.BookId).ToListAsync(ct));
    }

    [HttpPut("{bookId:int}")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Add(int bookId, CancellationToken ct)
    {
        var userId = UserId;
        if (userId <= 0) return Unauthorized();
        if (!await db.Books.AnyAsync(b => b.Id == bookId && b.Status == "ACTIVE" && b.Category.IsActive, ct))
            return NotFound(new { message = "Sách không còn hiển thị." });
        if (await db.Favorites.AnyAsync(x => x.UserId == userId && x.BookId == bookId, ct)) return NoContent();
        var item = new Favorite { UserId = userId, BookId = bookId };
        db.Favorites.Add(item);
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException)
        {
            db.Entry(item).State = EntityState.Detached;
            if (!await db.Favorites.AnyAsync(x => x.UserId == userId && x.BookId == bookId, ct)) throw;
        }
        return NoContent();
    }

    [HttpDelete("{bookId:int}")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Remove(int bookId, CancellationToken ct)
    {
        var userId = UserId;
        if (userId <= 0) return Unauthorized();
        await db.Favorites.Where(x => x.UserId == userId && x.BookId == bookId).ExecuteDeleteAsync(ct);
        return NoContent();
    }
}
