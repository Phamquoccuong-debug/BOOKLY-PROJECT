using BOOKLY.Api.DTOs.Cart;

namespace BOOKLY.Api.Services;

/// <summary>
/// Service interface for customer-owned persistent shopping cart operations.
/// </summary>
public interface ICartService
{
    public const int MaxQuantityPerCartItem = 999;

    Task<CartDto> GetCartAsync(int userId, CancellationToken cancellationToken = default);

    Task<CartDto> AddItemAsync(
        int userId,
        AddCartItemDto dto,
        CancellationToken cancellationToken = default);

    Task<CartDto> UpdateItemQuantityAsync(
        int userId,
        int bookId,
        UpdateCartItemDto dto,
        CancellationToken cancellationToken = default);

    Task<CartDto> RemoveItemAsync(
        int userId,
        int bookId,
        CancellationToken cancellationToken = default);

    Task<CartDto> ClearCartAsync(int userId, CancellationToken cancellationToken = default);
}
