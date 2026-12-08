using System.Data;
using BOOKLY.Api.Data;
using BOOKLY.Api.DTOs.Cart;
using BOOKLY.Api.Entities;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace BOOKLY.Api.Services;

/// <summary>
/// Service implementation for customer-owned persistent shopping cart operations.
/// Enforces ownership by authenticated UserId, public catalog eligibility,
/// live AvailableStock validation, checked arithmetic, and race-safe Cart/CartItem mutations.
/// </summary>
public class CartService : ICartService
{
    private const string StatusActive = "ACTIVE";
    private const string CartUniqueConstraint = "UQ_Carts_UserId";
    private const string CartUniqueIndexFallback = "IX_Carts_UserId";
    private const string CartItemUniqueConstraint = "UQ_CartItems_Cart_Book";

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

        var rawItems = await _context.CartItems
            .AsNoTracking()
            .Where(ci => ci.CartId == cartId.Value)
            .OrderBy(ci => ci.CreatedAt)
            .ThenBy(ci => ci.Id)
            .Select(ci => new
            {
                ci.BookId,
                ci.Book.Title,
                ci.Book.ISBN,
                ci.Book.CoverImageUrl,
                UnitPrice = ci.Book.Price,
                ci.Quantity,
                AvailableStock = (ci.Book.Inventory != null && ci.Book.Inventory.QuantityOnHand > ci.Book.Inventory.QuantityReserved)
                    ? ci.Book.Inventory.QuantityOnHand - ci.Book.Inventory.QuantityReserved
                    : 0,
                BookStatus = ci.Book.Status,
                CategoryIsActive = ci.Book.Category.IsActive,
                HasInventory = ci.Book.Inventory != null
            })
            .ToListAsync(cancellationToken);

        var items = new List<CartItemDto>(rawItems.Count);
        var totalQuantity = 0;
        long subtotal = 0;

        foreach (var row in rawItems)
        {
            long lineTotal;
            try
            {
                lineTotal = checked(row.UnitPrice * row.Quantity);
                subtotal = checked(subtotal + lineTotal);
                totalQuantity = checked(totalQuantity + row.Quantity);
            }
            catch (OverflowException)
            {
                throw new CartValidationException("Giá trị giỏ hàng vượt quá giới hạn tính toán cho phép.");
            }

            items.Add(new CartItemDto
            {
                BookId = row.BookId,
                Title = row.Title,
                ISBN = row.ISBN,
                CoverImageUrl = row.CoverImageUrl,
                UnitPrice = row.UnitPrice,
                Quantity = row.Quantity,
                LineTotal = lineTotal,
                AvailableStock = row.AvailableStock,
                BookStatus = row.BookStatus,
                IsAvailable = row.BookStatus == StatusActive &&
                              row.CategoryIsActive &&
                              row.HasInventory &&
                              row.AvailableStock >= row.Quantity
            });
        }

        return new CartDto
        {
            Items = items,
            TotalQuantity = totalQuantity,
            Subtotal = subtotal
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

        if (dto.Quantity < 1 || dto.Quantity > ICartService.MaxQuantityPerCartItem)
        {
            throw new CartValidationException(
                $"Số lượng mỗi sản phẩm trong giỏ phải từ 1 đến {ICartService.MaxQuantityPerCartItem}.");
        }

        var now = DateTime.UtcNow;
        var cartId = await GetOrCreateCartIdAsync(userId, now, cancellationToken);

        await using var transaction = await _context.Database.BeginTransactionAsync(
            IsolationLevel.ReadCommitted,
            cancellationToken);
        try
        {
            // Parent-first lock ordering (Carts -> CartItems -> Inventory) prevents deadlocks and race conditions with Checkout.
            var lockedCartRows = await TouchCartUpdatedAtAsync(cartId, now, cancellationToken);
            if (lockedCartRows == 0)
            {
                throw new CartConflictException("Giỏ hàng hiện không khả dụng. Vui lòng thử lại.");
            }

            var bookSnap = await ValidateSellableBookAndGetSnapshotAsync(dto.BookId, cancellationToken);
            var maxSafeQtyForPrice = GetMaxSafeQuantityForPrice(bookSnap.UnitPrice);
            if (dto.Quantity > maxSafeQtyForPrice)
            {
                throw new CartValidationException("Giá trị sản phẩm vượt quá giới hạn tính toán cho phép.");
            }

            if (bookSnap.AvailableStock < dto.Quantity)
            {
                throw new CartConflictException(
                    $"Số lượng yêu cầu ({dto.Quantity}) vượt quá tồn kho khả dụng ({bookSnap.AvailableStock}).");
            }

            var maxLimitExistingQty = ICartService.MaxQuantityPerCartItem - dto.Quantity;
            var maxPriceExistingQty = maxSafeQtyForPrice - dto.Quantity;
            var maxEffectiveExistingQty = Math.Min(maxLimitExistingQty, maxPriceExistingQty);
            var maxStockExistingQty = bookSnap.AvailableStock - dto.Quantity;

            var updatedRows = await _context.CartItems
                .Where(ci =>
                    ci.CartId == cartId &&
                    ci.BookId == dto.BookId &&
                    ci.Quantity <= maxEffectiveExistingQty &&
                    ci.Quantity <= maxStockExistingQty)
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
                    ThrowAddLimitOrConflictException(
                        existingQty.Value,
                        dto.Quantity,
                        maxLimitExistingQty,
                        maxPriceExistingQty,
                        bookSnap.AvailableStock);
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
                catch (DbUpdateException ex) when (IsUniqueConstraintViolation(ex, CartItemUniqueConstraint))
                {
                    _context.Entry(newItem).State = EntityState.Detached;

                    var latestSnap = await ValidateSellableBookAndGetSnapshotAsync(dto.BookId, cancellationToken);
                    var latestMaxSafeQtyForPrice = GetMaxSafeQuantityForPrice(latestSnap.UnitPrice);
                    if (dto.Quantity > latestMaxSafeQtyForPrice)
                    {
                        throw new CartValidationException("Giá trị sản phẩm vượt quá giới hạn tính toán cho phép.");
                    }

                    var latestMaxPriceExistingQty = latestMaxSafeQtyForPrice - dto.Quantity;
                    var latestMaxEffectiveExistingQty = Math.Min(maxLimitExistingQty, latestMaxPriceExistingQty);
                    var latestMaxStockExistingQty = latestSnap.AvailableStock - dto.Quantity;

                    var retryUpdated = await _context.CartItems
                        .Where(ci =>
                            ci.CartId == cartId &&
                            ci.BookId == dto.BookId &&
                            ci.Quantity <= latestMaxEffectiveExistingQty &&
                            ci.Quantity <= latestMaxStockExistingQty)
                        .ExecuteUpdateAsync(setters => setters
                            .SetProperty(ci => ci.Quantity, ci => ci.Quantity + dto.Quantity), cancellationToken);

                    if (retryUpdated == 0)
                    {
                        var concurrentQty = await _context.CartItems
                            .AsNoTracking()
                            .Where(ci => ci.CartId == cartId && ci.BookId == dto.BookId)
                            .Select(ci => (int?)ci.Quantity)
                            .FirstOrDefaultAsync(cancellationToken);

                        if (concurrentQty.HasValue)
                        {
                            ThrowAddLimitOrConflictException(
                                concurrentQty.Value,
                                dto.Quantity,
                                maxLimitExistingQty,
                                latestMaxPriceExistingQty,
                                latestSnap.AvailableStock);
                        }

                        throw new CartConflictException(
                            $"Số lượng yêu cầu vượt quá tồn kho khả dụng ({latestSnap.AvailableStock}).");
                    }
                }
            }

            await transaction.CommitAsync(cancellationToken);
        }
        catch
        {
            await SafeRollbackAsync(transaction);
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

        if (dto.Quantity < 1 || dto.Quantity > ICartService.MaxQuantityPerCartItem)
        {
            throw new CartValidationException(
                $"Số lượng mỗi sản phẩm trong giỏ phải từ 1 đến {ICartService.MaxQuantityPerCartItem}.");
        }

        var cartId = await _context.Carts
            .AsNoTracking()
            .Where(c => c.UserId == userId)
            .Select(c => (long?)c.Id)
            .FirstOrDefaultAsync(cancellationToken);

        if (!cartId.HasValue)
            throw new CartNotFoundException("Không tìm thấy sản phẩm trong giỏ hàng.");

        var now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync(
            IsolationLevel.ReadCommitted,
            cancellationToken);
        try
        {
            // Parent-first lock ordering (Carts -> CartItems -> Inventory) prevents deadlocks and stale stock checks with Checkout.
            var lockedCartRows = await TouchCartUpdatedAtAsync(cartId.Value, now, cancellationToken);
            if (lockedCartRows == 0)
                throw new CartNotFoundException("Không tìm thấy sản phẩm trong giỏ hàng.");

            var bookSnap = await ValidateSellableBookAndGetSnapshotAsync(bookId, cancellationToken);
            EnsureLineTotalDoesNotOverflow(bookSnap.UnitPrice, dto.Quantity);

            if (dto.Quantity > bookSnap.AvailableStock)
            {
                throw new CartConflictException(
                    $"Số lượng yêu cầu ({dto.Quantity}) vượt quá tồn kho khả dụng ({bookSnap.AvailableStock}).");
            }

            var rowsAffected = await _context.CartItems
                .Where(ci => ci.CartId == cartId.Value && ci.BookId == bookId)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(ci => ci.Quantity, dto.Quantity), cancellationToken);

            if (rowsAffected == 0)
                throw new CartNotFoundException($"Không tìm thấy sách ID {bookId} trong giỏ hàng.");

            await transaction.CommitAsync(cancellationToken);
        }
        catch
        {
            await SafeRollbackAsync(transaction);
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

        await using var transaction = await _context.Database.BeginTransactionAsync(
            IsolationLevel.ReadCommitted,
            cancellationToken);
        try
        {
            // Parent-first lock ordering (Carts -> CartItems) prevents deadlocks with Checkout.
            var lockedCartRows = await TouchCartUpdatedAtAsync(cartId.Value, now, cancellationToken);
            if (lockedCartRows == 0)
                throw new CartNotFoundException($"Không tìm thấy sách ID {bookId} trong giỏ hàng.");

            var rowsDeleted = await _context.CartItems
                .Where(ci => ci.CartId == cartId.Value && ci.BookId == bookId)
                .ExecuteDeleteAsync(cancellationToken);

            if (rowsDeleted == 0)
                throw new CartNotFoundException($"Không tìm thấy sách ID {bookId} trong giỏ hàng.");

            await transaction.CommitAsync(cancellationToken);
        }
        catch
        {
            await SafeRollbackAsync(transaction);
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

        await using var transaction = await _context.Database.BeginTransactionAsync(
            IsolationLevel.ReadCommitted,
            cancellationToken);
        try
        {
            // Parent-first lock ordering (Carts -> CartItems) prevents deadlocks with Checkout.
            var lockedCartRows = await TouchCartUpdatedAtAsync(cartId.Value, now, cancellationToken);
            if (lockedCartRows > 0)
            {
                await _context.CartItems
                    .Where(ci => ci.CartId == cartId.Value)
                    .ExecuteDeleteAsync(cancellationToken);
            }

            await transaction.CommitAsync(cancellationToken);
        }
        catch
        {
            await SafeRollbackAsync(transaction);
            throw;
        }

        return new CartDto();
    }

    // ── Private Helpers ─────────────────────────────────────────────────────

    private sealed record BookStockSnapshot(long UnitPrice, int AvailableStock);

    private async Task<BookStockSnapshot> ValidateSellableBookAndGetSnapshotAsync(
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
                b.Price,
                AvailableStock = (b.Inventory != null && b.Inventory.QuantityOnHand > b.Inventory.QuantityReserved)
                    ? b.Inventory.QuantityOnHand - b.Inventory.QuantityReserved
                    : 0
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (bookInfo == null)
            throw new CartNotFoundException($"Không tìm thấy sách với ID {bookId}.");

        if (!string.Equals(bookInfo.Status, StatusActive, StringComparison.Ordinal) || !bookInfo.CategoryIsActive)
            throw new CartValidationException("Sách này hiện không còn khả dụng để mua.");

        return new BookStockSnapshot(bookInfo.Price, bookInfo.AvailableStock);
    }

    private static int GetMaxSafeQuantityForPrice(long unitPrice)
    {
        if (unitPrice <= 0)
            return ICartService.MaxQuantityPerCartItem;

        return (int)Math.Max(0, Math.Min(ICartService.MaxQuantityPerCartItem, long.MaxValue / unitPrice));
    }

    private static void ThrowAddLimitOrConflictException(
        int existingQty,
        int addQty,
        int maxLimitExistingQty,
        int maxPriceExistingQty,
        int availableStock)
    {
        if (existingQty > maxLimitExistingQty)
        {
            throw new CartValidationException(
                $"Tổng số lượng cho một đầu sách trong giỏ không được vượt quá {ICartService.MaxQuantityPerCartItem}.");
        }

        if (existingQty > maxPriceExistingQty)
        {
            throw new CartValidationException("Giá trị sản phẩm vượt quá giới hạn tính toán cho phép.");
        }

        throw new CartConflictException(
            $"Tổng số lượng trong giỏ ({existingQty} + {addQty}) vượt quá tồn kho khả dụng ({availableStock}).");
    }

    private static void EnsureLineTotalDoesNotOverflow(long unitPrice, int quantity)
    {
        try
        {
            _ = checked(unitPrice * quantity);
        }
        catch (OverflowException)
        {
            throw new CartValidationException("Giá trị sản phẩm vượt quá giới hạn tính toán cho phép.");
        }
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
        catch (DbUpdateException ex) when (
            IsUniqueConstraintViolation(ex, CartUniqueConstraint) ||
            IsUniqueConstraintViolation(ex, CartUniqueIndexFallback))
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

    private Task<int> TouchCartUpdatedAtAsync(
        long cartId,
        DateTime now,
        CancellationToken cancellationToken)
    {
        return _context.Carts
            .Where(c => c.Id == cartId)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(c => c.UpdatedAt, now), cancellationToken);
    }

    private static async Task SafeRollbackAsync(IDbContextTransaction transaction)
    {
        try
        {
            await transaction.RollbackAsync(CancellationToken.None);
        }
        catch
        {
            // Preserve the original exception that triggered the rollback.
        }
    }

    private static bool IsUniqueConstraintViolation(DbUpdateException ex, string expectedConstraintName)
    {
        return ex.InnerException is SqlException sqlEx &&
               (sqlEx.Number == 2601 || sqlEx.Number == 2627) &&
               sqlEx.Message.Contains(expectedConstraintName, StringComparison.OrdinalIgnoreCase);
    }
}
