using BOOKLY.Api.DTOs.Categories;

namespace BOOKLY.Api.Services;

/// <summary>
/// Service interface defining public and administrative business operations for Categories.
/// </summary>
public interface ICategoryService
{
    // ── Public Storefront Operations ────────────────────────────────────────

    /// <summary>
    /// Retrieves all active categories for public display on the storefront.
    /// Does not include inactive/hidden categories.
    /// </summary>
    Task<IEnumerable<CategoryResponseDto>> GetActiveCategoriesAsync();

    /// <summary>
    /// Retrieves an active category by its integer ID.
    /// Returns null if the category does not exist or has been deactivated.
    /// </summary>
    Task<CategoryResponseDto?> GetActiveCategoryByIdAsync(int id);

    /// <summary>
    /// Retrieves an active category by its URL slug.
    /// Returns null if the category does not exist or has been deactivated.
    /// </summary>
    Task<CategoryResponseDto?> GetActiveCategoryBySlugAsync(string slug);

    // ── Admin Management Operations ─────────────────────────────────────────

    /// <summary>
    /// Retrieves all categories for administrative management, including inactive categories.
    /// BooksCount includes all associated books regardless of status.
    /// </summary>
    Task<IEnumerable<CategoryManagementDto>> GetAllCategoriesForAdminAsync();

    /// <summary>
    /// Retrieves a single category by ID for administrative management, regardless of active status.
    /// Returns null if the category does not exist.
    /// </summary>
    Task<CategoryManagementDto?> GetCategoryForAdminByIdAsync(int id);

    /// <summary>
    /// Creates a new category. Name and Slug are validated and normalized.
    /// Newly created categories are always initialized with IsActive = true.
    /// Throws CategoryValidationException if inputs are invalid.
    /// Throws CategoryConflictException if the slug already exists.
    /// </summary>
    Task<CategoryManagementDto> CreateCategoryAsync(CreateCategoryDto dto);

    /// <summary>
    /// Updates the Name and Slug of an existing category.
    /// Does not modify IsActive or CreatedAt.
    /// Throws CategoryNotFoundException if the category is not found.
    /// Throws CategoryValidationException if inputs are invalid.
    /// Throws CategoryConflictException if the new slug is taken by another category.
    /// </summary>
    Task<CategoryManagementDto> UpdateCategoryAsync(int id, UpdateCategoryDto dto);

    /// <summary>
    /// Updates the active/inactive status of an existing category.
    /// Does not modify Name, Slug, or CreatedAt.
    /// Throws CategoryNotFoundException if the category is not found.
    /// Throws CategoryValidationException if IsActive is missing.
    /// </summary>
    Task<CategoryManagementDto> UpdateCategoryStatusAsync(int id, UpdateCategoryStatusDto dto);
}
