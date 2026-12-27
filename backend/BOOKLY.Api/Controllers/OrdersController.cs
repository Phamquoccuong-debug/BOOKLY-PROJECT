using System.Security.Claims;
using BOOKLY.Api.Constants;
using BOOKLY.Api.DTOs.Orders;
using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BOOKLY.Api.Controllers;

/// <summary>
/// Customer-only controller for checkout, viewing personal orders, self-cancellation,
/// and sandbox/mock VNPAY payment confirmation.
/// Staff and Admin accounts are denied via AppPolicies.RequireCustomer.
/// </summary>
[ApiController]
[Route("api/orders")]
[Authorize(Policy = AppPolicies.RequireCustomer)]
public class OrdersController : ControllerBase
{
    private readonly IOrderService _orderService;
    private readonly IConfiguration _configuration;
    private readonly IHostEnvironment _environment;

    public OrdersController(
        IOrderService orderService,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        _orderService = orderService;
        _configuration = configuration;
        _environment = environment;
    }

    /// <summary>
    /// Creates an order from the authenticated customer's shopping cart (COD or VNPAY Mock).
    /// </summary>
    [HttpPost("checkout")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Checkout(
        [FromBody] CheckoutRequestDto dto,
        CancellationToken cancellationToken)
    {
        if (!TryGetActorUserId(out var customerUserId))
            return BuildUnauthorizedResponse();

        return await ExecuteOrderActionAsync(async () =>
        {
            var created = await _orderService.CheckoutAsync(customerUserId, dto, cancellationToken);
            return CreatedAtAction(
                nameof(GetMyOrderDetail),
                new { orderId = created.Id },
                created);
        });
    }

    /// <summary>
    /// Retrieves a paginated list of orders owned by the authenticated customer.
    /// </summary>
    [HttpGet("my")]
    public async Task<IActionResult> GetMyOrders(
        [FromQuery] OrderQueryParams query,
        CancellationToken cancellationToken)
    {
        if (!TryGetActorUserId(out var customerUserId))
            return BuildUnauthorizedResponse();

        return await ExecuteOrderActionAsync(async () =>
        {
            var result = await _orderService.GetMyOrdersAsync(customerUserId, query, cancellationToken);
            return Ok(result);
        });
    }

    /// <summary>
    /// Retrieves full details of a specific order owned by the authenticated customer.
    /// Returns 404 when the order does not exist or belongs to another customer.
    /// </summary>
    [HttpGet("{orderId:long}")]
    public async Task<IActionResult> GetMyOrderDetail(
        long orderId,
        CancellationToken cancellationToken)
    {
        if (!TryGetActorUserId(out var customerUserId))
            return BuildUnauthorizedResponse();

        return await ExecuteOrderActionAsync(async () =>
        {
            var detail = await _orderService.GetMyOrderDetailAsync(customerUserId, orderId, cancellationToken);
            return Ok(detail);
        });
    }

    /// <summary>
    /// Cancels an eligible order owned by the authenticated customer and releases reserved inventory.
    /// </summary>
    [HttpPost("{orderId:long}/cancel")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> CancelOrder(
        long orderId,
        CancellationToken cancellationToken)
    {
        if (!TryGetActorUserId(out var customerUserId))
            return BuildUnauthorizedResponse();

        return await ExecuteOrderActionAsync(async () =>
        {
            var updated = await _orderService.CancelOrderAsync(customerUserId, orderId, cancellationToken);
            return Ok(updated);
        });
    }

    /// <summary>
    /// Sandbox/Mock-only endpoint for simulating a VNPAY payment outcome (PAID or FAILED).
    /// Idempotent per TxnRef and never overwrites completed transactions.
    /// </summary>
    [HttpPost("{orderId:long}/mock-vnpay-callback")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> MockVnpayCallback(
        long orderId,
        [FromBody] MockVnpayCallbackDto dto,
        CancellationToken cancellationToken)
    {
        var allowMockVnpay = _configuration.GetValue<bool?>("Payment:AllowMockVnpay")
            ?? _environment.IsDevelopment();

        if (!allowMockVnpay)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new
            {
                status = "mock_vnpay_disabled",
                message = "Chế độ mô phỏng thanh toán VNPAY hiện không được bật trên môi trường này."
            });
        }

        if (!TryGetActorUserId(out var customerUserId))
            return BuildUnauthorizedResponse();

        return await ExecuteOrderActionAsync(async () =>
        {
            var updated = await _orderService.MockVnpayCallbackAsync(customerUserId, orderId, dto, cancellationToken);
            return Ok(updated);
        });
    }

    private bool TryGetActorUserId(out int userId)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(userIdClaim, out userId) && userId > 0;
    }

    private UnauthorizedObjectResult BuildUnauthorizedResponse()
    {
        return Unauthorized(new
        {
            status = "unauthorized",
            message = "Không xác định được danh tính người dùng từ phiên đăng nhập."
        });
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
        catch (SettingsNotFoundException ex)
        {
            return StatusCode(StatusCodes.Status500InternalServerError, new
            {
                status = "configuration_error",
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
