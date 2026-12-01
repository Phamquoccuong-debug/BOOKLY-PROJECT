using BOOKLY.Api.Data;
using BOOKLY.Api.DTOs.Cart;
using BOOKLY.Api.Entities;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace BOOKLY.Api.Services;

/// <summary>
/// Service implementation for customer-owned persistent shopping cart operations.
/// Enforces ownership by authenticated UserId, public catalog eligibility,
/// live AvailableStock validation, and race-safe Cart/CartItem mutations.
/// </summary>
public class CartService : ICartService
{
    private const string StatusActive = "ACTIVE";

    private readonly ApplicationDbContext _context;

    public CartService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<CartDto> GetCartAsync(int userId, CancellationToken cancellationToken = default)
    {
        if (userId <= 0)
            throw new CartValidationException("Không xác định được người dùng hợp lệ.");

        var cartId = await _context.Carts
            .AsNoTracking()
            .Where(c => c.UserId == userId)
            .Select(c => (long?)c.Id)
            .FirstOrDefaultAsync(cancellationToken);

        if (!cartId.HasValue)
            return new CartDto();

        var items = await _context.CartItems
            .AsNoTracking()
            .Where(ci => ci.CartId == cartId.Value)
            .OrderBy(ci => ci.CreatedAt)
            .ThenBy(ci => ci.Id)
            .Select(ci => new CartItemDto
            {
                BookId = ci.BookId,
                Title = ci.Book.Title,
                ISBN = ci.Book.ISBN,
                CoverImageUrl = ci.Book.CoverImageUrl,
                UnitPrice = ci.Book.Price,
                Quantity = ci.Quantity,
                LineTotal = ci.Book.Price * ci.Quantity,
                AvailableStock = (ci.Book.Inventory != null && ci.Book.Inventory.QuantityOnHand > ci.Book.Inventory.QuantityReserved)
                    ? ci.Book.Inventory.QuantityOnHand - ci.Book.Inventory.QuantityReserved
                    : 0,
                BookStatus = ci.Book.Status,
                IsAvailable = ci.Book.Status == StatusActive &&
                              ci.Book.Category.IsActive &&
                              ci.Book.Inventory != null &&
                              (ci.Book.Inventory.QuantityOnHand - ci.Book.Inventory.QuantityReserved) >= ci.Quantity
            })
            .ToListAsync(cancellationToken);

        return new CartDto
        {
            Items = items,
            TotalQuantity = items.Sum(i => i.Quantity),
            Subtotal = items.Sum(i => i.LineTotal)
        };
    }

    public async Task<CartDto> AddItemAsync(
        int userId,
        AddCartItemDto dto,
        CancellationToken cancellationToken = default)
    {
        if (userId <= 0)
            throw new CartValidationException("Không xác định được người dùng hợp lệ.");

        if (dto == null)
            throw new CartValidationException("Dữ liệu thêm vào giỏ hàng không được để trống.");

        if (dto.BookId <= 0)
            throw new CartValidationException("BookId phải là số nguyên dương.");

        if (dto.Quantity <= 0)
            throw new CartValidationException("Số lượng phải là số nguyên dương.");

        var availableStock = await ValidateSellableBookAndGetStockAsync(dto.BookId, cancellationToken);
        if (availableStock < dto.Quantity)
        {
            throw new CartConflictException(
                $"Số lượng yêu cầu ({dto.Quantity}) vượt quá tồn kho khả dụng ({availableStock}).");
        }

        var now = DateTime.UtcNow;
        var cartId = await GetOrCreateCartIdAsync(userId, now, cancellationToken);

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var updatedRows = await _context.CartItems
                .Where(ci =>
                    ci.CartId == cartId &&
                    ci.BookId == dto.BookId &&
                    ci.Quantity <= availableStock - dto.Quantity)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(ci => ci.Quantity, ci => ci.Quantity + dto.Quantity), cancellationToken);

            if (updatedRows == 0)
            {
                var existingQty = await _context.CartItems
                    .AsNoTracking()
                    .Where(ci => ci.CartId == cartId && ci.BookId == dto.BookId)
                    .Select(ci => (int?)ci.Quantity)
                    .FirstOrDefaultAsync(cancellationToken);

                if (existingQty.HasValue)
                {
                    await transaction.RollbackAsync(cancellationToken);
                    throw new CartConflictException(
                        $"Tổng số lượng trong giỏ ({existingQty.Value} + {dto.Quantity}) vượt quá tồn kho khả dụng ({availableStock}).");
                }

                var newItem = new CartItem
                {
                    CartId = cartId,
                    BookId = dto.BookId,
                    Quantity = dto.Quantity,
                    CreatedAt = now
                };

                _context.CartItems.Add(newItem);
                try
                {
                    await _context.SaveChangesAsync(cancellationToken);
                }
                catch (DbUpdateException ex) when (IsUniqueConstraintViolation(ex))
                {
                    _context.Entry(newItem).State = EntityState.Detached;

                    var latestStock = await ValidateSellableBookAndGetStockAsync(dto.BookId, cancellationToken);
                    var retryUpdated = await _context.CartItems
                        .Where(ci =>
                            ci.CartId == cartId &&
                            ci.BookId == dto.BookId &&
                            ci.Quantity <= latestStock - dto.Quantity)
                        .ExecuteUpdateAsync(setters => setters
                            .SetProperty(ci => ci.Quantity, ci => ci.Quantity + dto.Quantity), cancellationToken);

                    if (retryUpdated == 0)
                    {
                        await transaction.RollbackAsync(cancellationToken);
                        throw new CartConflictException(
                            $"Số lượng yêu cầu vượt quá tồn kho khả dụng ({latestStock}).");
                    }
                }
            }

            await TouchCartUpdatedAtAsync(cartId, now, cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }

        return await GetCartAsync(userId, cancellationToken);
    }

    public async Task<CartDto> UpdateItemQuantityAsync(
        int userId,
        int bookId,
        UpdateCartItemDto dto,
        CancellationToken cancellationToken = default)
    {
        if (userId <= 0)
            throw new CartValidationException("Không xác định được người dùng hợp lệ.");

        if (bookId <= 0)
            throw new CartValidationException("BookId phải là số nguyên dương.");

        if (dto == null)
            throw new CartValidationException("Dữ liệu cập nhật giỏ hàng không được để trống.");

        if (dto.Quantity <= 0)
            throw new CartValidationException("Số lượng phải là số nguyên dương.");

        var cartId = await _context.Carts
            .AsNoTracking()
            .Where(c => c.UserId == userId)
            .Select(c => (long?)c.Id)
            .FirstOrDefaultAsync(cancellationToken);

        if (!cartId.HasValue)
            throw new CartNotFoundException("Không tìm thấy sản phẩm trong giỏ hàng.");

        var availableStock = await ValidateSellableBookAndGetStockAsync(bookId, cancellationToken);
        if (dto.Quantity > availableStock)
        {
            throw new CartConflictException(
                $"Số lượng yêu cầu ({dto.Quantity}) vượt quá tồn kho khả dụng ({availableStock}).");
        }

        var now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var rowsAffected = await _context.CartItems
                .Where(ci => ci.CartId == cartId.Value && ci.BookId == bookId)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(ci => ci.Quantity, dto.Quantity), cancellationToken);

            if (rowsAffected == 0)
            {
                await transaction.RollbackAsync(cancellationToken);
                throw new CartNotFoundException($"Không tìm thấy sách ID {bookId} trong giỏ hàng.");
            }

            await TouchCartUpdatedAtAsync(cartId.Value, now, cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }

        return await GetCartAsync(userId, cancellationToken);
    }

    public async Task<CartDto> RemoveItemAsync(
        int userId,
        int bookId,
        CancellationToken cancellationToken = default)
    {
        if (userId <= 0)
            throw new CartValidationException("Không xác định được người dùng hợp lệ.");

        if (bookId <= 0)
            throw new CartValidationException("BookId phải là số nguyên dương.");

        var cartId = await _context.Carts
            .AsNoTracking()
            .Where(c => c.UserId == userId)
            .Select(c => (long?)c.Id)
            .FirstOrDefaultAsync(cancellationToken);

        if (!cartId.HasValue)
            throw new CartNotFoundException($"Không tìm thấy sách ID {bookId} trong giỏ hàng.");

        var now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var rowsDeleted = await _context.CartItems
                .Where(ci => ci.CartId == cartId.Value && ci.BookId == bookId)
                .ExecuteDeleteAsync(cancellationToken);

            if (rowsDeleted == 0)
            {
                await transaction.RollbackAsync(cancellationToken);
                throw new CartNotFoundException($"Không tìm thấy sách ID {bookId} trong giỏ hàng.");
            }

            await TouchCartUpdatedAtAsync(cartId.Value, now, cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }

        return await GetCartAsync(userId, cancellationToken);
    }

    public async Task<CartDto> ClearCartAsync(int userId, CancellationToken cancellationToken = default)
    {
        if (userId <= 0)
            throw new CartValidationException("Không xác định được người dùng hợp lệ.");

        var cartId = await _context.Carts
            .AsNoTracking()
            .Where(c => c.UserId == userId)
            .Select(c => (long?)c.Id)
            .FirstOrDefaultAsync(cancellationToken);

        if (!cartId.HasValue)
            return new CartDto();

        var now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            await _context.CartItems
                .Where(ci => ci.CartId == cartId.Value)
                .ExecuteDeleteAsync(cancellationToken);

            await TouchCartUpdatedAtAsync(cartId.Value, now, cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }

        return new CartDto();
    }

    // ── Private Helpers ─────────────────────────────────────────────────────

    private async Task<int> ValidateSellableBookAndGetStockAsync(
        int bookId,
        CancellationToken cancellationToken)
    {
        var bookInfo = await _context.Books
            .AsNoTracking()
            .Where(b => b.Id == bookId)
            .Select(b => new
            {
                b.Status,
                CategoryIsActive = b.Category.IsActive,
                AvailableStock = (b.Inventory != null && b.Inventory.QuantityOnHand > b.Inventory.QuantityReserved)
                    ? b.Inventory.QuantityOnHand - b.Inventory.QuantityReserved
                    : 0
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (bookInfo == null)
            throw new CartNotFoundException($"Không tìm thấy sách với ID {bookId}.");

        if (!string.Equals(bookInfo.Status, StatusActive, StringComparison.Ordinal) || !bookInfo.CategoryIsActive)
        {
            throw new CartValidationException("Sách này hiện không còn khả dụng để mua.");
        }

        return bookInfo.AvailableStock;
    }

    private async Task<long> GetOrCreateCartIdAsync(
        int userId,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var existingCartId = await _context.Carts
            .AsNoTracking()
            .Where(c => c.UserId == userId)
            .Select(c => (long?)c.Id)
            .FirstOrDefaultAsync(cancellationToken);

        if (existingCartId.HasValue)
            return existingCartId.Value;

        var cart = new Cart
        {
            UserId = userId,
            CreatedAt = now,
            UpdatedAt = now
        };

        _context.Carts.Add(cart);
        try
        {
            await _context.SaveChangesAsync(cancellationToken);
            return cart.Id;
        }
        catch (DbUpdateException ex) when (IsUniqueConstraintViolation(ex))
        {
            _context.Entry(cart).State = EntityState.Detached;

            var concurrentCartId = await _context.Carts
                .AsNoTracking()
                .Where(c => c.UserId == userId)
                .Select(c => (long?)c.Id)
                .FirstOrDefaultAsync(cancellationToken);

            if (concurrentCartId.HasValue)
                return concurrentCartId.Value;

            throw;
        }
    }

    private Task TouchCartUpdatedAtAsync(
        long cartId,
        DateTime now,
        CancellationToken cancellationToken)
    {
        return _context.Carts
            .Where(c => c.Id == cartId)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(c => c.UpdatedAt, now), cancellationToken);
    }

    private static bool IsUniqueConstraintViolation(DbUpdateException ex)
    {
        return ex.InnerException is SqlException sqlEx &&
               (sqlEx.Number == 2601 || sqlEx.Number == 2627);
    }
}
