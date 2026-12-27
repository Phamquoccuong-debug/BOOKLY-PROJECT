using BOOKLY.Api.Constants;
using BOOKLY.Api.Data;
using BOOKLY.Api.DTOs.Banners;
using BOOKLY.Api.Entities;
using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BOOKLY.Api.Controllers;

/// <summary>
/// Public storefront endpoint returning active homepage hero banners ordered by display priority.
/// </summary>
[ApiController]
[Route("api/banners")]
public class BannersController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public BannersController(ApplicationDbContext context)
    {
        _context = context;
    }

    /// <summary>
    /// Returns active homepage hero banners ordered by DisplayOrder ascending.
    /// </summary>
    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> GetActiveBanners(CancellationToken cancellationToken)
    {
        var banners = await _context.HeroBanners
            .AsNoTracking()
            .Where(b => b.IsActive)
            .OrderBy(b => b.DisplayOrder)
            .ThenBy(b => b.Id)
            .Select(b => new HeroBannerDto
            {
                Id = b.Id,
                Eyebrow = b.Eyebrow,
                Title = b.Title,
                Subtitle = b.Subtitle,
                ImageUrl = b.ImageUrl,
                CtaLabel = b.CtaLabel,
                CtaLink = b.CtaLink,
                DisplayOrder = b.DisplayOrder,
                IsActive = b.IsActive,
                CreatedAt = b.CreatedAt,
                UpdatedAt = b.UpdatedAt
            })
            .ToListAsync(cancellationToken);

        return Ok(banners);
    }
}

/// <summary>
/// Administrative CRUD endpoints for managing homepage hero banners.
/// </summary>
[ApiController]
[Route("api/admin/banners")]
[Authorize(Policy = AppPolicies.RequireAdmin)]
public class AdminBannersController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public AdminBannersController(ApplicationDbContext context)
    {
        _context = context;
    }

    /// <summary>
    /// Lists all homepage hero banners (both active and hidden) ordered by DisplayOrder.
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var banners = await _context.HeroBanners
            .AsNoTracking()
            .OrderBy(b => b.DisplayOrder)
            .ThenBy(b => b.Id)
            .Select(b => ToDto(b))
            .ToListAsync(cancellationToken);

        return Ok(banners);
    }

    /// <summary>
    /// Creates a new homepage hero banner slide.
    /// </summary>
    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Create(
        [FromBody] SaveHeroBannerDto dto,
        CancellationToken cancellationToken)
    {
        var validationError = ValidatePayload(dto);
        if (validationError is not null)
        {
            return BadRequest(new { message = validationError });
        }

        var now = DateTime.UtcNow;
        var entity = new HeroBanner
        {
            Eyebrow = TrimOrNull(dto.Eyebrow),
            Title = dto.Title.Trim(),
            Subtitle = TrimOrNull(dto.Subtitle),
            ImageUrl = dto.ImageUrl.Trim(),
            CtaLabel = TrimOrNull(dto.CtaLabel),
            CtaLink = TrimOrNull(dto.CtaLink),
            DisplayOrder = dto.DisplayOrder,
            IsActive = dto.IsActive,
            CreatedAt = now,
            UpdatedAt = now
        };

        _context.HeroBanners.Add(entity);
        await _context.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(GetAll), new { id = entity.Id }, ToDto(entity));
    }

    /// <summary>
    /// Updates an existing homepage hero banner slide.
    /// </summary>
    [HttpPut("{id:int}")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] SaveHeroBannerDto dto,
        CancellationToken cancellationToken)
    {
        var validationError = ValidatePayload(dto);
        if (validationError is not null)
        {
            return BadRequest(new { message = validationError });
        }

        var entity = await _context.HeroBanners
            .FirstOrDefaultAsync(b => b.Id == id, cancellationToken);

        if (entity is null)
        {
            return NotFound(new { message = $"Không tìm thấy banner với ID {id}." });
        }

        entity.Eyebrow = TrimOrNull(dto.Eyebrow);
        entity.Title = dto.Title.Trim();
        entity.Subtitle = TrimOrNull(dto.Subtitle);
        entity.ImageUrl = dto.ImageUrl.Trim();
        entity.CtaLabel = TrimOrNull(dto.CtaLabel);
        entity.CtaLink = TrimOrNull(dto.CtaLink);
        entity.DisplayOrder = dto.DisplayOrder;
        entity.IsActive = dto.IsActive;
        entity.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync(cancellationToken);
        return Ok(ToDto(entity));
    }

    /// <summary>
    /// Toggles visibility (active or hidden) for a homepage hero banner slide.
    /// </summary>
    [HttpPatch("{id:int}/status")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> UpdateStatus(
        int id,
        [FromBody] UpdateHeroBannerStatusDto dto,
        CancellationToken cancellationToken)
    {
        var entity = await _context.HeroBanners
            .FirstOrDefaultAsync(b => b.Id == id, cancellationToken);

        if (entity is null)
        {
            return NotFound(new { message = $"Không tìm thấy banner với ID {id}." });
        }

        entity.IsActive = dto.IsActive;
        entity.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);

        return Ok(ToDto(entity));
    }

    /// <summary>
    /// Permanently deletes a homepage hero banner slide.
    /// </summary>
    [HttpDelete("{id:int}")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Delete(
        int id,
        CancellationToken cancellationToken)
    {
        var entity = await _context.HeroBanners
            .FirstOrDefaultAsync(b => b.Id == id, cancellationToken);

        if (entity is null)
        {
            return NotFound(new { message = $"Không tìm thấy banner với ID {id}." });
        }

        _context.HeroBanners.Remove(entity);
        await _context.SaveChangesAsync(cancellationToken);

        return NoContent();
    }

    private static string? ValidatePayload(SaveHeroBannerDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Title))
        {
            return "Tiêu đề banner không được để trống.";
        }

        if (!ImageUploadValidator.IsSafeMediaUrl(dto.ImageUrl))
        {
            return "Đường dẫn ảnh banner không hợp lệ (chỉ chấp nhận ảnh đã tải lên hoặc URL http/https).";
        }

        if (!ImageUploadValidator.IsSafeNavigationLink(dto.CtaLink))
        {
            return "Đường dẫn nút hành động (CTA Link) không hợp lệ.";
        }

        return null;
    }

    private static string? TrimOrNull(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static HeroBannerDto ToDto(HeroBanner entity) => new()
    {
        Id = entity.Id,
        Eyebrow = entity.Eyebrow,
        Title = entity.Title,
        Subtitle = entity.Subtitle,
        ImageUrl = entity.ImageUrl,
        CtaLabel = entity.CtaLabel,
        CtaLink = entity.CtaLink,
        DisplayOrder = entity.DisplayOrder,
        IsActive = entity.IsActive,
        CreatedAt = entity.CreatedAt,
        UpdatedAt = entity.UpdatedAt
    };
}
