using BOOKLY.Api.Constants;
using BOOKLY.Api.DTOs.Books;
using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BOOKLY.Api.Controllers;

/// <summary>
/// Administration controller providing book management endpoints for Staff and Admin.
/// Base access requires RequireStaffOrAdmin; price, category, creation, and visibility
/// status operations are strictly restricted to RequireAdmin.
/// </summary>
[ApiController]
[Route("api/admin/books")]
[Authorize(Policy = AppPolicies.RequireStaffOrAdmin)]
public class AdminBooksController : ControllerBase
{
    private readonly IBookService _bookService;

    public AdminBooksController(IBookService bookService)
    {
        _bookService = bookService;
    }

    /// <summary>
    /// Retrieves a paginated list of all books (ACTIVE and HIDDEN) for Staff and Admin management.
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] AdminBookQueryParams query,
        CancellationToken cancellationToken)
    {
        return await ExecuteBookActionAsync(async () =>
        {
            var result = await _bookService.GetAdminBooksAsync(query, cancellationToken);
            return Ok(result);
        });
    }

    /// <summary>
    /// Retrieves full management details of a single book (ACTIVE or HIDDEN) by ID.
    /// </summary>
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(
        int id,
        CancellationToken cancellationToken)
    {
        return await ExecuteBookActionAsync(async () =>
        {
            var book = await _bookService.GetAdminBookByIdAsync(id, cancellationToken);
            return Ok(book);
        });
    }

    /// <summary>
    /// Creates a new book (Admin only).
    /// </summary>
    [HttpPost]
    [Authorize(Policy = AppPolicies.RequireAdmin)]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Create(
        [FromBody] CreateBookDto dto,
        CancellationToken cancellationToken)
    {
        return await ExecuteBookActionAsync(async () =>
        {
            var created = await _bookService.CreateBookAsync(dto, cancellationToken);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        });
    }

    /// <summary>
    /// Updates basic book metadata (Staff and Admin).
    /// Does not modify Price, CategoryId, Status, or Inventory.
    /// </summary>
    [HttpPut("{id:int}/basic")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> UpdateBasic(
        int id,
        [FromBody] UpdateBookBasicDto dto,
        CancellationToken cancellationToken)
    {
        return await ExecuteBookActionAsync(async () =>
        {
            var updated = await _bookService.UpdateBookBasicAsync(id, dto, cancellationToken);
            return Ok(updated);
        });
    }

    /// <summary>
    /// Updates full book details including Price and CategoryId (Admin only).
    /// </summary>
    [HttpPut("{id:int}")]
    [Authorize(Policy = AppPolicies.RequireAdmin)]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> UpdateByAdmin(
        int id,
        [FromBody] UpdateBookDto dto,
        CancellationToken cancellationToken)
    {
        return await ExecuteBookActionAsync(async () =>
        {
            var updated = await _bookService.UpdateBookByAdminAsync(id, dto, cancellationToken);
            return Ok(updated);
        });
    }

    /// <summary>
    /// Updates a book's visibility status ('ACTIVE' or 'HIDDEN') (Admin only).
    /// </summary>
    [HttpPatch("{id:int}/status")]
    [Authorize(Policy = AppPolicies.RequireAdmin)]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> UpdateStatus(
        int id,
        [FromBody] UpdateBookStatusDto dto,
        CancellationToken cancellationToken)
    {
        return await ExecuteBookActionAsync(async () =>
        {
            var updated = await _bookService.UpdateBookStatusAsync(id, dto, cancellationToken);
            return Ok(updated);
        });
    }

    private async Task<IActionResult> ExecuteBookActionAsync(Func<Task<IActionResult>> action)
    {
        try
        {
            return await action();
        }
        catch (BookNotFoundException ex)
        {
            return NotFound(new
            {
                status = "not_found",
                message = ex.Message
            });
        }
        catch (BookValidationException ex)
        {
            return BadRequest(new
            {
                status = "validation_error",
                message = ex.Message
            });
        }
        catch (BookConflictException ex)
        {
            return Conflict(new
            {
                status = "isbn_conflict",
                message = ex.Message
            });
        }
    }
}
