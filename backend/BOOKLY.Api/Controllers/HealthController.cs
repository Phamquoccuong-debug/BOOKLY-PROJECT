using BOOKLY.Api.Data;
using Microsoft.AspNetCore.Mvc;

namespace BOOKLY.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class HealthController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public HealthController(ApplicationDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public IActionResult Get()
    {
        return Ok(new
        {
            status = "Healthy",
            application = "BOOKLY.Api",
            timestamp = DateTime.UtcNow
        });
    }

    [HttpGet("database")]
    public async Task<IActionResult> CheckDatabase()
    {
        try
        {
            bool canConnect = await _context.Database.CanConnectAsync();
            if (canConnect)
            {
                return Ok(new
                {
                    status = "Healthy",
                    database = "BookstoreDB",
                    canConnect = true,
                    timestamp = DateTime.UtcNow
                });
            }

            return StatusCode(StatusCodes.Status503ServiceUnavailable, new
            {
                status = "Unhealthy",
                database = "BookstoreDB",
                canConnect = false,
                message = "Database is reachable but connection check returned false."
            });
        }
        catch (Exception)
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new
            {
                status = "Unhealthy",
                database = "BookstoreDB",
                canConnect = false,
                message = "Unable to connect to the database."
            });
        }
    }
}
