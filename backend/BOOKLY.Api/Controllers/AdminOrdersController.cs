using System.Security.Claims;
using BOOKLY.Api.Constants;
using BOOKLY.Api.DTOs.Orders;
using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BOOKLY.Api.Controllers;

/// <summary>
/// Administration controller for Staff and Admin order management and fulfillment transitions.
/// </summary>
[ApiController]
[Route("api/admin/orders")]
[Authorize(Policy = AppPolicies.RequireStaffOrAdmin)]
public class AdminOrdersController : ControllerBase
{
    private readonly IOrderService _orderService;

    public AdminOrdersController(IOrderService orderService)
    {
        _orderService = orderService;
    }

    /// <summary>
    /// Retrieves a paginated and filterable list of all orders (Staff &amp; Admin).
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetOrders(
        [FromQuery] AdminOrderQueryParams query,
        CancellationToken cancellationToken)
    {
        return await ExecuteOrderActionAsync(async () =>
        {
            var result = await _orderService.GetOrdersAsync(query, cancellationToken);
            return Ok(result);
        });
    }

    /// <summary>
    /// Retrieves full details of any order by identifier (Staff &amp; Admin).
    /// </summary>
    [HttpGet("{orderId:long}")]
    public async Task<IActionResult> GetOrderDetail(
        long orderId,
        CancellationToken cancellationToken)
    {
        return await ExecuteOrderActionAsync(async () =>
        {
            var detail = await _orderService.GetOrderDetailAsync(orderId, cancellationToken);
            return Ok(detail);
        });
    }

    /// <summary>
    /// Advances an order along the server-enforced state machine (PROCESSING, SHIPPING, COMPLETED, CANCELLED).
    /// </summary>
    [HttpPatch("{orderId:long}/status")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> UpdateOrderStatus(
        long orderId,
        [FromBody] UpdateOrderStatusDto dto,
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

        return await ExecuteOrderActionAsync(async () =>
        {
            var updated = await _orderService.UpdateOrderStatusAsync(orderId, dto, actorUserId, cancellationToken);
            return Ok(updated);
        });
    }

    private bool TryGetActorUserId(out int userId)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(userIdClaim, out userId) && userId > 0;
    }

    private async Task<IActionResult> ExecuteOrderActionAsync(Func<Task<IActionResult>> action)
    {
        try
        {
            return await action();
        }
        catch (OrderNotFoundException ex)
        {
            return NotFound(new
            {
                status = "not_found",
                message = ex.Message
            });
        }
        catch (OrderValidationException ex)
        {
            return BadRequest(new
            {
                status = "validation_error",
                message = ex.Message
            });
        }
        catch (OrderConflictException ex)
        {
            return Conflict(new
            {
                status = "order_conflict",
                message = ex.Message
            });
        }
        catch (OrderForbiddenException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new
            {
                status = "forbidden",
                message = ex.Message
            });
        }
    }
}
