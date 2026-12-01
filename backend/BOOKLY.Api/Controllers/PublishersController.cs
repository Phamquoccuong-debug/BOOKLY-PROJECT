using BOOKLY.Api.Constants;
using BOOKLY.Api.Data;
using BOOKLY.Api.DTOs.Books;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BOOKLY.Api.Controllers;

/// <summary>
/// Read-only controller providing publisher lookup data for Staff and Admin book management.
/// </summary>
[ApiController]
[Route("api/publishers")]
[Authorize(Policy = AppPolicies.RequireStaffOrAdmin)]
public class PublishersController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public PublishersController(ApplicationDbContext context)
    {
        _context = context;
    }

    /// <summary>
    /// Retrieves all publishers ordered alphabetically by Name.
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var publishers = await _context.Publishers
            .AsNoTracking()
            .OrderBy(p => p.Name)
            .Select(p => new PublisherSummaryDto
            {
                Id = p.Id,
                Name = p.Name
            })
            .ToListAsync(cancellationToken);

        return Ok(publishers);
    }
}
