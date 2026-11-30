using BOOKLY.Api.Data;
using BOOKLY.Api.DTOs.Categories;
using BOOKLY.Api.Entities;
using BOOKLY.Api.Helpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace BOOKLY.Api.Services;

/// <summary>
/// Service implementation providing public and administrative category business logic.
/// </summary>
public class CategoryService : ICategoryService
{
    private readonly ApplicationDbContext _context;
    private readonly ILogger<CategoryService> _logger;

    public CategoryService(ApplicationDbContext context, ILogger<CategoryService> logger)
    {
        _context = context;
        _logger = logger;
    }

    // ── Public Storefront Operations ────────────────────────────────────────

    public async Task<IEnumerable<CategoryResponseDto>> GetActiveCategoriesAsync()
    {
        return await _context.Categories
            .AsNoTracking()
            .Where(c => c.IsActive)
            .OrderBy(c => c.Name)
            .Select(c => new CategoryResponseDto
            {
                Id = c.Id,
                Name = c.Name,
                Slug = c.Slug
            })
            .ToListAsync();
    }

    public async Task<CategoryResponseDto?> GetActiveCategoryByIdAsync(int id)
    {
        return await _context.Categories
            .AsNoTracking()
            .Where(c => c.Id == id && c.IsActive)
            .Select(c => new CategoryResponseDto
            {
                Id = c.Id,
                Name = c.Name,
                Slug = c.Slug
            })
            .FirstOrDefaultAsync();
    }

    public async Task<CategoryResponseDto?> GetActiveCategoryBySlugAsync(string slug)
    {
        if (string.IsNullOrWhiteSpace(slug))
            return null;

        var normalizedSlug = SlugHelper.NormalizeSlug(slug);
        if (!SlugHelper.IsValidSlug(normalizedSlug))
            return null;

        return await _context.Categories
            .AsNoTracking()
            .Where(c => c.Slug == normalizedSlug && c.IsActive)
            .Select(c => new CategoryResponseDto
            {
                Id = c.Id,
                Name = c.Name,
                Slug = c.Slug
            })
            .FirstOrDefaultAsync();
    }

    // ── Admin Management Operations ─────────────────────────────────────────

    public async Task<IEnumerable<CategoryManagementDto>> GetAllCategoriesForAdminAsync()
    {
        return await _context.Categories
            .AsNoTracking()
            .OrderBy(c => c.Name)
            .Select(c => new CategoryManagementDto
            {
                Id = c.Id,
                Name = c.Name,
                Slug = c.Slug,
                IsActive = c.IsActive,
                CreatedAt = c.CreatedAt,
                BooksCount = c.Books.Count()
            })
            .ToListAsync();
    }

    public async Task<CategoryManagementDto?> GetCategoryForAdminByIdAsync(int id)
    {
        return await _context.Categories
            .AsNoTracking()
            .Where(c => c.Id == id)
            .Select(c => new CategoryManagementDto
            {
                Id = c.Id,
                Name = c.Name,
                Slug = c.Slug,
                IsActive = c.IsActive,
                CreatedAt = c.CreatedAt,
                BooksCount = c.Books.Count()
            })
            .FirstOrDefaultAsync();
    }

    public async Task<CategoryManagementDto> CreateCategoryAsync(CreateCategoryDto dto)
    {
        if (dto == null)
            throw new CategoryValidationException("Dữ liệu danh mục không được để trống.");

        // 1. Trim & Validate Name
        var trimmedName = dto.Name?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(trimmedName))
            throw new CategoryValidationException("Tên danh mục không được để trống.");

        if (trimmedName.Length > 150)
            throw new CategoryValidationException("Tên danh mục tối đa 150 ký tự.");

        // 2. Determine Slug: Auto-generate from Name if omitted; otherwise normalize entered slug
        string finalSlug;
        if (string.IsNullOrWhiteSpace(dto.Slug))
        {
            finalSlug = SlugHelper.GenerateSlug(trimmedName);
        }
        else
        {
            finalSlug = SlugHelper.NormalizeSlug(dto.Slug);
        }

        // 3. Validate Slug format & length
        if (string.IsNullOrEmpty(finalSlug))
            throw new CategoryValidationException("Tên danh mục hoặc slug phải chứa ít nhất một chữ cái hoặc chữ số hợp lệ để tạo URL slug.");

        if (!SlugHelper.IsValidSlug(finalSlug))
            throw new CategoryValidationException("Slug danh mục không hợp lệ hoặc vượt quá 180 ký tự.");

        // 4. Pre-check Slug Uniqueness in Database
        var slugExists = await _context.Categories.AnyAsync(c => c.Slug == finalSlug);
        if (slugExists)
            throw new CategoryConflictException($"Slug '{finalSlug}' đã tồn tại trong hệ thống. Vui lòng chọn một slug khác.");

        // 5. Construct Entity with IsActive = true
        var category = new Category
        {
            Name = trimmedName,
            Slug = finalSlug,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        // 6. Save and handle race-condition unique constraint violations
        try
        {
            _context.Categories.Add(category);
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException ex)
        {
            if (IsSlugUniqueConstraintViolation(ex))
            {
                _logger.LogWarning("Race condition detected on category slug '{Slug}'", finalSlug);
                throw new CategoryConflictException($"Slug '{finalSlug}' đã được tạo bởi một phiên làm việc khác.");
            }
            throw;
        }

        return new CategoryManagementDto
        {
            Id = category.Id,
            Name = category.Name,
            Slug = category.Slug,
            IsActive = category.IsActive,
            CreatedAt = category.CreatedAt,
            BooksCount = 0
        };
    }

    public async Task<CategoryManagementDto> UpdateCategoryAsync(int id, UpdateCategoryDto dto)
    {
        if (dto == null)
            throw new CategoryValidationException("Dữ liệu danh mục không được để trống.");

        // 1. Locate Category (do not filter IsActive)
        var category = await _context.Categories.FirstOrDefaultAsync(c => c.Id == id);
        if (category == null)
            throw new CategoryNotFoundException($"Không tìm thấy danh mục với ID {id}.");

        // 2. Trim & Validate Name
        var trimmedName = dto.Name?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(trimmedName))
            throw new CategoryValidationException("Tên danh mục không được để trống.");

        if (trimmedName.Length > 150)
            throw new CategoryValidationException("Tên danh mục tối đa 150 ký tự.");

        // 3. Normalize Slug (do NOT auto-generate from Name on update)
        var normalizedSlug = SlugHelper.NormalizeSlug(dto.Slug);
        if (string.IsNullOrEmpty(normalizedSlug) || !SlugHelper.IsValidSlug(normalizedSlug))
            throw new CategoryValidationException("Slug danh mục không hợp lệ hoặc vượt quá 180 ký tự.");

        // 4. Check Slug Uniqueness excluding current Category ID
        var slugExists = await _context.Categories.AnyAsync(c => c.Slug == normalizedSlug && c.Id != id);
        if (slugExists)
            throw new CategoryConflictException($"Slug '{normalizedSlug}' đã được sử dụng bởi danh mục khác.");

        // 5. Update only Name and Slug; preserve IsActive and CreatedAt
        category.Name = trimmedName;
        category.Slug = normalizedSlug;

        // 6. Save and handle race-condition unique constraint violations
        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException ex)
        {
            if (IsSlugUniqueConstraintViolation(ex))
            {
                _logger.LogWarning("Race condition detected on updating category ID {Id} to slug '{Slug}'", id, normalizedSlug);
                throw new CategoryConflictException($"Slug '{normalizedSlug}' đã được sử dụng bởi danh mục khác.");
            }
            throw;
        }

        var booksCount = await _context.Books.CountAsync(b => b.CategoryId == id);
        return new CategoryManagementDto
        {
            Id = category.Id,
            Name = category.Name,
            Slug = category.Slug,
            IsActive = category.IsActive,
            CreatedAt = category.CreatedAt,
            BooksCount = booksCount
        };
    }

    public async Task<CategoryManagementDto> UpdateCategoryStatusAsync(int id, UpdateCategoryStatusDto dto)
    {
        if (dto == null || !dto.IsActive.HasValue)
            throw new CategoryValidationException("Trạng thái IsActive là bắt buộc (true hoặc false).");

        // 1. Locate Category (do not filter IsActive)
        var category = await _context.Categories.FirstOrDefaultAsync(c => c.Id == id);
        if (category == null)
            throw new CategoryNotFoundException($"Không tìm thấy danh mục với ID {id}.");

        // 2. Update only IsActive; preserve Name, Slug, and CreatedAt
        category.IsActive = dto.IsActive.Value;
        await _context.SaveChangesAsync();

        var booksCount = await _context.Books.CountAsync(b => b.CategoryId == id);
        return new CategoryManagementDto
        {
            Id = category.Id,
            Name = category.Name,
            Slug = category.Slug,
            IsActive = category.IsActive,
            CreatedAt = category.CreatedAt,
            BooksCount = booksCount
        };
    }

    // ── Helper Methods ──────────────────────────────────────────────────────

    /// <summary>
    /// Checks whether the DbUpdateException was caused by a violation of the SQL Server
    /// unique index/constraint 'UQ_Categories_Slug' (error numbers 2601 or 2627).
    /// </summary>
    private static bool IsSlugUniqueConstraintViolation(DbUpdateException ex)
    {
        if (ex.InnerException is Microsoft.Data.SqlClient.SqlException sqlEx)
        {
            if (sqlEx.Number == 2601 || sqlEx.Number == 2627)
            {
                return sqlEx.Message.Contains("UQ_Categories_Slug", StringComparison.OrdinalIgnoreCase);
            }
        }
        return false;
    }
}
