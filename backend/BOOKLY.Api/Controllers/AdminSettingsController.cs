using System.Security.Claims;
using BOOKLY.Api.Constants;
using BOOKLY.Api.DTOs.Settings;
using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BOOKLY.Api.Controllers;

/// <summary>
/// Administration controller for viewing (Staff &amp; Admin) and updating (Admin only) system settings.
/// </summary>
[ApiController]
[Route("api/admin/settings")]
[Authorize(Policy = AppPolicies.RequireStaffOrAdmin)]
public class AdminSettingsController : ControllerBase
{
    private readonly ISettingsService _settingsService;

    public AdminSettingsController(ISettingsService settingsService)
    {
        _settingsService = settingsService;
    }

    /// <summary>
    /// Retrieves the current shipping fee configuration (Staff &amp; Admin).
    /// </summary>
    [HttpGet("shipping-fee")]
    public async Task<IActionResult> GetShippingFee(CancellationToken cancellationToken)
    {
        return await ExecuteSettingsActionAsync(async () =>
        {
            var result = await _settingsService.GetShippingFeeAsync(cancellationToken);
            return Ok(result);
        });
    }

    /// <summary>
    /// Updates the system shipping fee configuration (Admin only).
    /// </summary>
    [HttpPut("shipping-fee")]
    [Authorize(Policy = AppPolicies.RequireAdmin)]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> UpdateShippingFee(
        [FromBody] UpdateShippingFeeDto dto,
        CancellationToken cancellationToken)
    {
        if (!TryGetActorUserId(out var actorUserId))
        {
            return Unauthorized(new
            {
                status = "unauthorized",
                message = "Không xác định được danh tính người dùng từ phiên đăng nhập."
            });
        }

        return await ExecuteSettingsActionAsync(async () =>
        {
            var updated = await _settingsService.UpdateShippingFeeAsync(dto, actorUserId, cancellationToken);
            return Ok(updated);
        });
    }

    private bool TryGetActorUserId(out int userId)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(userIdClaim, out userId) && userId > 0;
    }

    private async Task<IActionResult> ExecuteSettingsActionAsync(Func<Task<IActionResult>> action)
    {
        try
        {
            return await action();
        }
        catch (SettingsNotFoundException ex)
        {
            return NotFound(new
            {
                status = "not_found",
                message = ex.Message
            });
        }
        catch (SettingsValidationException ex)
        {
            return BadRequest(new
            {
                status = "validation_error",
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
