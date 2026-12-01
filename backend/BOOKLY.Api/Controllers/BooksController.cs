using BOOKLY.Api.DTOs.Books;
using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BOOKLY.Api.Controllers;

/// <summary>
/// Public controller providing read-only storefront book endpoints.
/// Accessible by all users, including anonymous guests and customers.
/// </summary>
[ApiController]
[Route("api/books")]
[AllowAnonymous]
public class BooksController : ControllerBase
{
    private readonly IBookService _bookService;

    public BooksController(IBookService bookService)
    {
        _bookService = bookService;
    }

    /// <summary>
    /// Retrieves a paginated list of active books in active categories.
    /// Supports search, category filtering, and sorting.
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetPublicBooks(
        [FromQuery] BookQueryParams query,
        CancellationToken cancellationToken)
    {
        var result = await _bookService.GetPublicBooksAsync(query, cancellationToken);
        return Ok(result);
    }

    /// <summary>
    /// Retrieves full public details of a single active book by ID.
    /// Returns 404 Not Found if the book does not exist, is hidden, or belongs to an inactive category.
    /// </summary>
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetPublicBookById(
        int id,
        CancellationToken cancellationToken)
    {
        try
        {
            var book = await _bookService.GetPublicBookByIdAsync(id, cancellationToken);
            return Ok(book);
        }
        catch (BookNotFoundException ex)
        {
            return NotFound(new
            {
                status = "not_found",
                message = ex.Message
            });
        }
    }
}
