using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using BOOKLY.Api.Constants;
using BOOKLY.Api.Data;
using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BOOKLY.Api.Controllers;

[ApiController]
[Route("api/promotions")]
public sealed class PromotionsController(ApplicationDbContext db, ISettingsService settings) : ControllerBase
{
    public sealed record QuoteInput([Required, StringLength(50)] string Code, [MaxLength(200)] int[]? SelectedBookIds);

    [HttpGet("active")]
    [AllowAnonymous]
    public async Task<IActionResult> Active(CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        return Ok(await db.Promotions.AsNoTracking()
            .Where(p => p.IsActive && p.StartAt <= now && now < p.EndAt &&
                (!p.UsageLimit.HasValue || p.UsedCount < p.UsageLimit.Value))
            .OrderBy(p => p.EndAt).Select(p => new { p.Code, p.DiscountType, p.DiscountValue, p.MinOrderAmount, p.EndAt }).ToListAsync(ct));
    }

    [HttpPost("quote")]
    [Authorize(Policy = AppPolicies.RequireCustomer)]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Quote(QuoteInput input, CancellationToken ct)
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId) || userId <= 0)
            return Unauthorized();
        try
        {
            var code = PromotionRules.NormalizeCode(input.Code);
            var cart = await db.CartItems.AsNoTracking().Where(ci => ci.Cart.UserId == userId)
                .Select(ci => new { ci.BookId, ci.Quantity, ci.Book.Price, ci.Book.Status, ci.Book.Category.IsActive,
                    Stock = ci.Book.Inventory == null ? 0 : ci.Book.Inventory.QuantityOnHand - ci.Book.Inventory.QuantityReserved })
                .ToListAsync(ct);
            var selected = CartSelection.Validate(input.SelectedBookIds, cart.Select(x => x.BookId));
            var items = selected is null ? cart : cart.Where(x => selected.Contains(x.BookId)).ToList();
            if (items.Count == 0 || items.Any(x => x.Status != "ACTIVE" || !x.IsActive || x.Quantity < 1 || x.Quantity > x.Stock || x.Price < 0))
                throw new OrderValidationException("Giỏ hàng được chọn không hợp lệ hoặc không đủ tồn kho.");
            var subtotal = items.Aggregate(0L, (sum, x) => checked(sum + checked(x.Price * x.Quantity)));
            var promotion = await db.Promotions.AsNoTracking().SingleOrDefaultAsync(x => x.Code == code, ct);
            var discountAmount = PromotionRules.Calculate(promotion, subtotal, DateTime.UtcNow);
            var shippingFee = (await settings.GetShippingFeeAsync(ct)).ShippingFee;
            return Ok(new { code, subtotal, shippingFee, discountAmount, totalAmount = checked(subtotal + shippingFee - discountAmount) });
        }
        catch (OrderValidationException e) { return BadRequest(new { message = e.Message }); }
        catch (OverflowException) { return BadRequest(new { message = "Giá trị giỏ hàng vượt giới hạn." }); }
        catch (SettingsConfigurationException e) { return StatusCode(503, new { message = e.Message }); }
    }
}

[ApiController]
[Route("api/admin/promotions")]
[Authorize(Policy = AppPolicies.RequireAdmin)]
public sealed class AdminPromotionsController(ApplicationDbContext db) : ControllerBase
{
    public sealed record PromotionInput([Required, StringLength(50)] string Code, [Required] string DiscountType, long DiscountValue,
        long MinOrderAmount, DateTimeOffset StartAt, DateTimeOffset EndAt, int? UsageLimit, bool IsActive);

    [HttpGet]
    public async Task<IActionResult> List(CancellationToken ct) =>
        Ok(await db.Promotions.AsNoTracking().OrderByDescending(x => x.CreatedAt).ToListAsync(ct));

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Create(PromotionInput input, CancellationToken ct)
    {
        try
        {
            var code = PromotionRules.NormalizeCode(input.Code);
            var type = input.DiscountType.Trim().ToUpperInvariant();
            PromotionRules.ValidateConfiguration(type, input.DiscountValue, input.MinOrderAmount, input.StartAt.UtcDateTime, input.EndAt.UtcDateTime, input.UsageLimit);
            if (await db.Promotions.AnyAsync(x => x.Code == code, ct)) return Conflict(new { message = "Mã ưu đãi đã tồn tại." });
            var item = new BOOKLY.Api.Entities.Promotion { Code = code, DiscountType = type, DiscountValue = input.DiscountValue,
                MinOrderAmount = input.MinOrderAmount, StartAt = input.StartAt.UtcDateTime, EndAt = input.EndAt.UtcDateTime,
                UsageLimit = input.UsageLimit, IsActive = input.IsActive, UsedCount = 0 };
            db.Promotions.Add(item);
            await db.SaveChangesAsync(ct);
            return StatusCode(201, item);
        }
        catch (OrderValidationException e) { return BadRequest(new { message = e.Message }); }
        catch (DbUpdateException) { return Conflict(new { message = "Không thể lưu mã ưu đãi, vui lòng kiểm tra mã và điều kiện." }); }
    }

    [HttpPut("{id:int}")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Update(int id, PromotionInput input, CancellationToken ct)
    {
        try
        {
            var code = PromotionRules.NormalizeCode(input.Code);
            var type = input.DiscountType.Trim().ToUpperInvariant();
            var start = input.StartAt.UtcDateTime;
            var end = input.EndAt.UtcDateTime;
            PromotionRules.ValidateConfiguration(type, input.DiscountValue, input.MinOrderAmount, start, end, input.UsageLimit);
            if (!await db.Promotions.AnyAsync(x => x.Id == id, ct)) return NotFound();
            if (await db.Promotions.AnyAsync(x => x.Id != id && x.Code == code, ct)) return Conflict(new { message = "Mã ưu đãi đã tồn tại." });
            var changed = await db.Promotions.Where(x => x.Id == id && (!input.UsageLimit.HasValue || x.UsedCount <= input.UsageLimit.Value))
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.Code, code).SetProperty(x => x.DiscountType, type)
                    .SetProperty(x => x.DiscountValue, input.DiscountValue).SetProperty(x => x.MinOrderAmount, input.MinOrderAmount)
                    .SetProperty(x => x.StartAt, start).SetProperty(x => x.EndAt, end).SetProperty(x => x.UsageLimit, input.UsageLimit)
                    .SetProperty(x => x.IsActive, input.IsActive), ct);
            if (changed == 0) return Conflict(new { message = "Giới hạn lượt dùng không được nhỏ hơn số lượt đã dùng." });
            return NoContent();
        }
        catch (OrderValidationException e) { return BadRequest(new { message = e.Message }); }
        catch (DbUpdateException) { return Conflict(new { message = "Thay đổi ưu đãi không hợp lệ." }); }
        catch (Microsoft.Data.SqlClient.SqlException e) when (e.Number is 2601 or 2627 or 547)
        { return Conflict(new { message = "Mã ưu đãi trùng hoặc vi phạm điều kiện dữ liệu." }); }
    }
}
