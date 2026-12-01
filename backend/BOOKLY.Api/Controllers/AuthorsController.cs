using BOOKLY.Api.Constants;
using BOOKLY.Api.Data;
using BOOKLY.Api.DTOs.Books;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BOOKLY.Api.Controllers;

/// <summary>
/// Read-only controller providing author lookup data for Staff and Admin book management.
/// </summary>
[ApiController]
[Route("api/authors")]
[Authorize(Policy = AppPolicies.RequireStaffOrAdmin)]
public class AuthorsController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public AuthorsController(ApplicationDbContext context)
    {
        _context = context;
    }

    /// <summary>
    /// Retrieves all authors ordered alphabetically by Name.
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var authors = await _context.Authors
            .AsNoTracking()
            .OrderBy(a => a.Name)
            .Select(a => new AuthorSummaryDto
            {
                Id = a.Id,
                Name = a.Name
            })
            .ToListAsync(cancellationToken);

        return Ok(authors);
    }
}
