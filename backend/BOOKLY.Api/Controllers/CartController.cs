using System.Security.Claims;
using BOOKLY.Api.Constants;
using BOOKLY.Api.DTOs.Cart;
using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BOOKLY.Api.Controllers;

/// <summary>
/// Customer-only controller for persistent shopping cart operations.
/// Staff and Admin accounts are denied via AppPolicies.RequireCustomer.
/// </summary>
[ApiController]
[Route("api/cart")]
[Authorize(Policy = AppPolicies.RequireCustomer)]
public class CartController : ControllerBase
{
    private readonly ICartService _cartService;

    public CartController(ICartService cartService)
    {
        _cartService = cartService;
    }

    /// <summary>
    /// Retrieves the authenticated customer's current shopping cart without mutating the database.
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetCart(CancellationToken cancellationToken)
    {
        if (!TryGetActorUserId(out var userId))
            return BuildUnauthorizedResponse();

        return await ExecuteCartActionAsync(async () =>
        {
            var cart = await _cartService.GetCartAsync(userId, cancellationToken);
            return Ok(cart);
        });
    }

    /// <summary>
    /// Adds a book to the authenticated customer's shopping cart or increments its quantity.
    /// </summary>
    [HttpPost("items")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> AddItem(
        [FromBody] AddCartItemDto dto,
        CancellationToken cancellationToken)
    {
        if (!TryGetActorUserId(out var userId))
            return BuildUnauthorizedResponse();

        return await ExecuteCartActionAsync(async () =>
        {
            var cart = await _cartService.AddItemAsync(userId, dto, cancellationToken);
            return Ok(cart);
        });
    }

    /// <summary>
    /// Updates the quantity of an existing book inside the authenticated customer's shopping cart.
    /// </summary>
    [HttpPut("items/{bookId:int}")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> UpdateItemQuantity(
        int bookId,
        [FromBody] UpdateCartItemDto dto,
        CancellationToken cancellationToken)
    {
        if (!TryGetActorUserId(out var userId))
            return BuildUnauthorizedResponse();

        return await ExecuteCartActionAsync(async () =>
        {
            var cart = await _cartService.UpdateItemQuantityAsync(userId, bookId, dto, cancellationToken);
            return Ok(cart);
        });
    }

    /// <summary>
    /// Removes a specific book from the authenticated customer's shopping cart.
    /// </summary>
    [HttpDelete("items/{bookId:int}")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> RemoveItem(
        int bookId,
        CancellationToken cancellationToken)
    {
        if (!TryGetActorUserId(out var userId))
            return BuildUnauthorizedResponse();

        return await ExecuteCartActionAsync(async () =>
        {
            var cart = await _cartService.RemoveItemAsync(userId, bookId, cancellationToken);
            return Ok(cart);
        });
    }

    /// <summary>
    /// Clears all items from the authenticated customer's shopping cart while preserving the Cart record.
    /// </summary>
    [HttpDelete]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> ClearCart(CancellationToken cancellationToken)
    {
        if (!TryGetActorUserId(out var userId))
            return BuildUnauthorizedResponse();

        return await ExecuteCartActionAsync(async () =>
        {
            var cart = await _cartService.ClearCartAsync(userId, cancellationToken);
            return Ok(cart);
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

    private async Task<IActionResult> ExecuteCartActionAsync(Func<Task<IActionResult>> action)
    {
        try
        {
            return await action();
        }
        catch (CartNotFoundException ex)
        {
            return NotFound(new
            {
                status = "not_found",
                message = ex.Message
            });
        }
        catch (CartValidationException ex)
        {
            return BadRequest(new
            {
                status = "validation_error",
                message = ex.Message
            });
        }
        catch (CartConflictException ex)
        {
            return Conflict(new
            {
                status = "cart_conflict",
                message = ex.Message
            });
        }
    }
}
