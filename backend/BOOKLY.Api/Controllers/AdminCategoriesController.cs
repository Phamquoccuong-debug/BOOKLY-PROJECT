using BOOKLY.Api.Constants;
using BOOKLY.Api.DTOs.Categories;
using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BOOKLY.Api.Controllers;

/// <summary>
/// Administration controller providing full category management endpoints.
/// Strictly protected by the RequireAdmin authorization policy.
/// </summary>
[ApiController]
[Route("api/admin/categories")]
[Authorize(Policy = AppPolicies.RequireAdmin)]
public class AdminCategoriesController : ControllerBase
{
    private readonly ICategoryService _categoryService;

    public AdminCategoriesController(ICategoryService categoryService)
    {
        _categoryService = categoryService;
    }

    /// <summary>
    /// Retrieves all categories for admin management, including active and inactive categories,
    /// along with the count of all associated books.
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var categories = await _categoryService.GetAllCategoriesForAdminAsync();
        return Ok(categories);
    }

    /// <summary>
    /// Retrieves a single category by its integer ID for admin management.
    /// </summary>
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var category = await _categoryService.GetCategoryForAdminByIdAsync(id);
        if (category == null)
        {
            return NotFound(new
            {
                status = "not_found",
                message = $"Không tìm thấy danh mục với ID {id}."
            });
        }

        return Ok(category);
    }

    /// <summary>
    /// Creates a new category.
    /// </summary>
    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Create([FromBody] CreateCategoryDto dto)
    {
        try
        {
            var created = await _categoryService.CreateCategoryAsync(dto);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        }
        catch (CategoryValidationException ex)
        {
            return BadRequest(new
            {
                status = "validation_error",
                message = ex.Message
            });
        }
        catch (CategoryConflictException ex)
        {
            return Conflict(new
            {
                status = "slug_conflict",
                message = ex.Message
            });
        }
    }

    /// <summary>
    /// Updates an existing category's Name and Slug.
    /// </summary>
    [HttpPut("{id:int}")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateCategoryDto dto)
    {
        try
        {
            var updated = await _categoryService.UpdateCategoryAsync(id, dto);
            return Ok(updated);
        }
        catch (CategoryNotFoundException ex)
        {
            return NotFound(new
            {
                status = "not_found",
                message = ex.Message
            });
        }
        catch (CategoryValidationException ex)
        {
            return BadRequest(new
            {
                status = "validation_error",
                message = ex.Message
            });
        }
        catch (CategoryConflictException ex)
        {
            return Conflict(new
            {
                status = "slug_conflict",
                message = ex.Message
            });
        }
    }

    /// <summary>
    /// Updates an existing category's active/inactive status.
    /// </summary>
    [HttpPatch("{id:int}/status")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> UpdateStatus(int id, [FromBody] UpdateCategoryStatusDto dto)
    {
        try
        {
            var updated = await _categoryService.UpdateCategoryStatusAsync(id, dto);
            return Ok(updated);
        }
        catch (CategoryNotFoundException ex)
        {
            return NotFound(new
            {
                status = "not_found",
                message = ex.Message
            });
        }
        catch (CategoryValidationException ex)
        {
            return BadRequest(new
            {
                status = "validation_error",
                message = ex.Message
            });
        }
    }
}
