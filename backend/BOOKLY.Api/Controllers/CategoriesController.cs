using BOOKLY.Api.DTOs.Categories;
using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BOOKLY.Api.Controllers;

/// <summary>
/// Public controller providing read-only category endpoints for storefront navigation.
/// Accessible by all users, including anonymous guests and customers.
/// </summary>
[ApiController]
[Route("api/categories")]
[AllowAnonymous]
public class CategoriesController : ControllerBase
{
    private readonly ICategoryService _categoryService;

    public CategoriesController(ICategoryService categoryService)
    {
        _categoryService = categoryService;
    }

    /// <summary>
    /// Retrieves all active categories currently visible on the storefront.
    /// Inactive categories are excluded.
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetActiveCategories()
    {
        var categories = await _categoryService.GetActiveCategoriesAsync();
        return Ok(categories);
    }

    /// <summary>
    /// Retrieves a single active category by its integer ID.
    /// Returns 404 Not Found if the category does not exist or is inactive.
    /// </summary>
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetActiveCategoryById(int id)
    {
        var category = await _categoryService.GetActiveCategoryByIdAsync(id);
        if (category == null)
        {
            return NotFound(new
            {
                status = "not_found",
                message = $"Không tìm thấy danh mục đang hoạt động với ID {id}."
            });
        }

        return Ok(category);
    }

    /// <summary>
    /// Retrieves a single active category by its URL slug.
    /// Returns 404 Not Found if the category does not exist, is invalid, or is inactive.
    /// </summary>
    [HttpGet("slug/{slug}")]
    public async Task<IActionResult> GetActiveCategoryBySlug(string slug)
    {
        var category = await _categoryService.GetActiveCategoryBySlugAsync(slug);
        if (category == null)
        {
            return NotFound(new
            {
                status = "not_found",
                message = $"Không tìm thấy danh mục đang hoạt động với slug '{slug}'."
            });
        }

        return Ok(category);
    }
}
