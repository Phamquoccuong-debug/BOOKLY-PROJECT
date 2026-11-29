using Microsoft.AspNetCore.Mvc;

namespace BOOKLY.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class HealthController : ControllerBase
{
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
}
