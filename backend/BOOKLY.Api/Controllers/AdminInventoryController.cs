using System.Security.Claims;
using BOOKLY.Api.Constants;
using BOOKLY.Api.DTOs.Inventory;
using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BOOKLY.Api.Controllers;

/// <summary>
/// Administration controller providing warehouse inventory management endpoints for Staff and Admin.
/// Base access requires RequireStaffOrAdmin (listing, logs, import);
/// controlled stocktake adjustment and threshold configuration are restricted to RequireAdmin.
/// </summary>
[ApiController]
[Route("api/admin/inventory")]
[Authorize(Policy = AppPolicies.RequireStaffOrAdmin)]
public class AdminInventoryController : ControllerBase
{
    private readonly IInventoryService _inventoryService;

    public AdminInventoryController(IInventoryService inventoryService)
    {
        _inventoryService = inventoryService;
    }

    /// <summary>
    /// Retrieves paginated inventory items with search, category, and stock status filtering (Staff &amp; Admin).
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetInventoryList(
        [FromQuery] InventoryQueryParams query,
        CancellationToken cancellationToken)
    {
        return await ExecuteInventoryActionAsync(async () =>
        {
            var result = await _inventoryService.GetInventoryListAsync(query, cancellationToken);
            return Ok(result);
        });
    }

    /// <summary>
    /// Retrieves paginated inventory transaction logs for a specific book (Staff &amp; Admin).
    /// </summary>
    [HttpGet("{bookId:int}/logs")]
    public async Task<IActionResult> GetInventoryLogs(
        int bookId,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        return await ExecuteInventoryActionAsync(async () =>
        {
            var result = await _inventoryService.GetInventoryLogsAsync(bookId, page, pageSize, cancellationToken);
            return Ok(result);
        });
    }

    /// <summary>
    /// Imports additional stock for a book and records an IMPORT log (Staff &amp; Admin).
    /// </summary>
    [HttpPost("{bookId:int}/import")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> ImportInventory(
        int bookId,
        [FromBody] ImportInventoryDto dto,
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

        return await ExecuteInventoryActionAsync(async () =>
        {
            var updated = await _inventoryService.ImportInventoryAsync(bookId, dto, actorUserId, cancellationToken);
            return Ok(updated);
        });
    }

    /// <summary>
    /// Performs a controlled stocktake adjustment by setting NewQuantityOnHand and records an ADJUST log (Admin only).
    /// </summary>
    [HttpPost("{bookId:int}/adjust")]
    [Authorize(Policy = AppPolicies.RequireAdmin)]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> AdjustInventory(
        int bookId,
        [FromBody] AdjustInventoryDto dto,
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

        return await ExecuteInventoryActionAsync(async () =>
        {
            var updated = await _inventoryService.AdjustInventoryAsync(bookId, dto, actorUserId, cancellationToken);
            return Ok(updated);
        });
    }

    /// <summary>
    /// Updates the low-stock warning threshold for a book (Admin only).
    /// </summary>
    [HttpPatch("{bookId:int}/threshold")]
    [Authorize(Policy = AppPolicies.RequireAdmin)]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> UpdateThreshold(
        int bookId,
        [FromBody] UpdateLowStockThresholdDto dto,
        CancellationToken cancellationToken)
    {
        return await ExecuteInventoryActionAsync(async () =>
        {
            var updated = await _inventoryService.UpdateLowStockThresholdAsync(bookId, dto, cancellationToken);
            return Ok(updated);
        });
    }

    private bool TryGetActorUserId(out int userId)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(userIdClaim, out userId) && userId > 0;
    }

    private async Task<IActionResult> ExecuteInventoryActionAsync(Func<Task<IActionResult>> action)
    {
        try
        {
            return await action();
        }
        catch (InventoryNotFoundException ex)
        {
            return NotFound(new
            {
                status = "not_found",
                message = ex.Message
            });
        }
        catch (InventoryValidationException ex)
        {
            return BadRequest(new
            {
                status = "validation_error",
                message = ex.Message
            });
        }
        catch (InventoryConflictException ex)
        {
            return Conflict(new
            {
                status = "inventory_conflict",
                message = ex.Message
            });
        }
    }
}
