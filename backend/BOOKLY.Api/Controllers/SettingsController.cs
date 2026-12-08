using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BOOKLY.Api.Controllers;

/// <summary>
/// Authenticated endpoint exposing read-only storefront settings (e.g. shipping fee)
/// to signed-in Customer, Staff, and Admin accounts.
/// </summary>
[ApiController]
[Route("api/settings")]
[Authorize]
public class SettingsController : ControllerBase
{
    private readonly ISettingsService _settingsService;

    public SettingsController(ISettingsService settingsService)
    {
        _settingsService = settingsService;
    }

    /// <summary>
    /// Retrieves the current system shipping fee (VND) from SystemSettings.
    /// </summary>
    [HttpGet("shipping-fee")]
    public async Task<IActionResult> GetShippingFee(CancellationToken cancellationToken)
    {
        try
        {
            var result = await _settingsService.GetShippingFeeAsync(cancellationToken);
            return Ok(result);
        }
        catch (SettingsNotFoundException ex)
        {
            return NotFound(new
            {
                status = "not_found",
                message = ex.Message
            });
        }
        catch (SettingsConfigurationException ex)
        {
            return StatusCode(StatusCodes.Status500InternalServerError, new
            {
                status = "configuration_error",
                message = ex.Message
            });
        }
    }
}
