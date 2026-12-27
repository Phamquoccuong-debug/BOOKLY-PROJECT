using BOOKLY.Api.Data;
using BOOKLY.Api.DTOs.Common;
using BOOKLY.Api.DTOs.Inventory;
using BOOKLY.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace BOOKLY.Api.Services;

/// <summary>
/// Service implementation providing atomic warehouse inventory operations and audit logging.
/// Uses database transactions and SQL-level ExecuteUpdateAsync to prevent lost updates
/// and enforce QuantityOnHand >= QuantityReserved without modifying the database schema.
/// </summary>
public class InventoryService : IInventoryService
{
    private const string ReasonImport = "IMPORT";
    private const string ReasonAdjust = "ADJUST";

    private readonly ApplicationDbContext _context;

    public InventoryService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<PagedResultDto<InventoryItemDto>> GetInventoryListAsync(
        InventoryQueryParams query,
        CancellationToken cancellationToken = default)
    {
        query ??= new InventoryQueryParams();

        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 50);

        IQueryable<Inventory> invQuery = _context.Inventory.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            invQuery = invQuery.Where(i =>
                i.Book.Title.Contains(term) ||
                (i.Book.ISBN != null && i.Book.ISBN.Contains(term)));
        }

        if (query.CategoryId.HasValue)
        {
            invQuery = invQuery.Where(i => i.Book.CategoryId == query.CategoryId.Value);
        }

        var stockStatus = query.StockStatus?.Trim().ToLowerInvariant() ?? "all";
        invQuery = stockStatus switch
        {
            "out_of_stock" => invQuery.Where(i => i.QuantityOnHand <= i.QuantityReserved),
            "low_stock" => invQuery.Where(i =>
                i.QuantityOnHand > i.QuantityReserved &&
                (i.QuantityOnHand - i.QuantityReserved) <= i.LowStockThreshold),
            "in_stock" => invQuery.Where(i =>
                (i.QuantityOnHand - i.QuantityReserved) > i.LowStockThreshold),
            "all" => invQuery,
            _ => throw new InventoryValidationException(
                "stockStatus chỉ chấp nhận: all, in_stock, low_stock, out_of_stock.")
        };

        var totalCount = await invQuery.CountAsync(cancellationToken);

        var items = await invQuery
            .OrderBy(i => i.Book.Title)
            .ThenBy(i => i.BookId)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(i => new InventoryItemDto
            {
                BookId = i.BookId,
                Title = i.Book.Title,
                ISBN = i.Book.ISBN,
                CoverImageUrl = i.Book.CoverImageUrl,
                CategoryId = i.Book.CategoryId,
                CategoryName = i.Book.Category.Name,
                BookStatus = i.Book.Status,
                QuantityOnHand = i.QuantityOnHand,
                QuantityReserved = i.QuantityReserved,
                AvailableStock = i.QuantityOnHand > i.QuantityReserved
                    ? i.QuantityOnHand - i.QuantityReserved
                    : 0,
                LowStockThreshold = i.LowStockThreshold,
                IsLowStock = i.QuantityOnHand > i.QuantityReserved &&
                             (i.QuantityOnHand - i.QuantityReserved) <= i.LowStockThreshold,
                UpdatedAt = i.UpdatedAt
            })
            .ToListAsync(cancellationToken);

        return new PagedResultDto<InventoryItemDto>
        {
            Items = items,
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize,
            TotalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)pageSize)
        };
    }

    public async Task<PagedResultDto<InventoryLogDto>> GetInventoryLogsAsync(
        int bookId,
        int page = 1,
        int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        if (bookId <= 0)
            throw new InventoryValidationException("BookId phải là số nguyên dương.");

        var inventoryExists = await _context.Inventory
            .AsNoTracking()
            .AnyAsync(i => i.BookId == bookId, cancellationToken);

        if (!inventoryExists)
            throw new InventoryNotFoundException($"Không tìm thấy dữ liệu tồn kho cho sách ID {bookId}.");

        var normalizedPage = Math.Max(1, page);
        var normalizedPageSize = Math.Clamp(pageSize, 1, 50);

        var logsQuery = _context.InventoryLogs
            .AsNoTracking()
            .Where(l => l.BookId == bookId);

        var totalCount = await logsQuery.CountAsync(cancellationToken);

        var items = await logsQuery
            .OrderByDescending(l => l.CreatedAt)
            .ThenByDescending(l => l.Id)
            .Skip((normalizedPage - 1) * normalizedPageSize)
            .Take(normalizedPageSize)
            .Select(l => new InventoryLogDto
            {
                Id = l.Id,
                BookId = l.BookId,
                ChangeQty = l.ChangeQty,
                QuantityOnHandChange = l.QuantityOnHandChange,
                QuantityReservedChange = l.QuantityReservedChange,
                Reason = l.Reason,
                OrderId = l.OrderId,
                CreatedBy = l.CreatedBy,
                CreatedByName = l.Creator != null ? l.Creator.FullName : null,
                CreatedByEmail = l.Creator != null ? l.Creator.Email : null,
                CreatedAt = l.CreatedAt
            })
            .ToListAsync(cancellationToken);

        return new PagedResultDto<InventoryLogDto>
        {
            Items = items,
            TotalCount = totalCount,
            Page = normalizedPage,
            PageSize = normalizedPageSize,
            TotalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)normalizedPageSize)
        };
    }

    public async Task<InventoryItemDto> ImportInventoryAsync(
        int bookId,
        ImportInventoryDto dto,
        int actorUserId,
        CancellationToken cancellationToken = default)
    {
        if (bookId <= 0)
            throw new InventoryValidationException("BookId phải là số nguyên dương.");

        if (dto == null)
            throw new InventoryValidationException("Dữ liệu nhập kho không được để trống.");

        if (dto.ImportQuantity <= 0)
            throw new InventoryValidationException("Số lượng nhập kho phải lớn hơn 0.");

        if (actorUserId <= 0)
            throw new InventoryValidationException("Không xác định được người thực hiện giao dịch.");

        var now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            // Atomic SQL-level increment prevents lost updates under concurrent imports
            var rowsAffected = await _context.Inventory
                .Where(i => i.BookId == bookId && i.QuantityOnHand <= int.MaxValue - dto.ImportQuantity)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(i => i.QuantityOnHand, i => i.QuantityOnHand + dto.ImportQuantity)
                    .SetProperty(i => i.UpdatedAt, now), cancellationToken);

            if (rowsAffected == 0)
            {
                var exists = await _context.Inventory
                    .AsNoTracking()
                    .AnyAsync(i => i.BookId == bookId, cancellationToken);

                await transaction.RollbackAsync(cancellationToken);

                if (!exists)
                    throw new InventoryNotFoundException($"Không tìm thấy dữ liệu tồn kho cho sách ID {bookId}.");

                throw new InventoryValidationException("Số lượng nhập kho vượt quá giới hạn tối đa cho phép.");
            }

            _context.InventoryLogs.Add(new InventoryLog
            {
                BookId = bookId,
                ChangeQty = dto.ImportQuantity,
                QuantityOnHandChange = dto.ImportQuantity,
                QuantityReservedChange = 0,
                Reason = ReasonImport,
                OrderId = null,
                CreatedBy = actorUserId,
                CreatedAt = now
            });

            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }

        return await GetInventoryItemByBookIdAsync(bookId, cancellationToken);
    }

    public async Task<InventoryItemDto> AdjustInventoryAsync(
        int bookId,
        AdjustInventoryDto dto,
        int actorUserId,
        CancellationToken cancellationToken = default)
    {
        if (bookId <= 0)
            throw new InventoryValidationException("BookId phải là số nguyên dương.");

        if (dto == null)
            throw new InventoryValidationException("Dữ liệu điều chỉnh kho không được để trống.");

        if (dto.NewQuantityOnHand < 0)
            throw new InventoryValidationException("Số lượng thực tế sau kiểm kê phải lớn hơn hoặc bằng 0.");

        if (actorUserId <= 0)
            throw new InventoryValidationException("Không xác định được người thực hiện giao dịch.");

        var now = DateTime.UtcNow;

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var current = await _context.Inventory
                .AsNoTracking()
                .Where(i => i.BookId == bookId)
                .Select(i => new { i.QuantityOnHand, i.QuantityReserved })
                .FirstOrDefaultAsync(cancellationToken);

            if (current == null)
            {
                await transaction.RollbackAsync(cancellationToken);
                throw new InventoryNotFoundException($"Không tìm thấy dữ liệu tồn kho cho sách ID {bookId}.");
            }

            if (dto.NewQuantityOnHand < current.QuantityReserved)
            {
                await transaction.RollbackAsync(cancellationToken);
                throw new InventoryValidationException(
                    $"Số lượng thực tế ({dto.NewQuantityOnHand}) không được nhỏ hơn số lượng đang giữ cho đơn hàng ({current.QuantityReserved}).");
            }

            var changeQty = dto.NewQuantityOnHand - current.QuantityOnHand;
            if (changeQty == 0)
            {
                await transaction.RollbackAsync(cancellationToken);
                throw new InventoryValidationException(
                    "Số lượng kiểm kê mới trùng với số lượng hiện tại (ChangeQty = 0).");
            }

            // Conditional atomic update enforces both optimistic state match and QuantityOnHand >= QuantityReserved
            var rowsAffected = await _context.Inventory
                .Where(i =>
                    i.BookId == bookId &&
                    i.QuantityOnHand == current.QuantityOnHand &&
                    dto.NewQuantityOnHand >= i.QuantityReserved)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(i => i.QuantityOnHand, dto.NewQuantityOnHand)
                    .SetProperty(i => i.UpdatedAt, now), cancellationToken);

            if (rowsAffected == 0)
            {
                await transaction.RollbackAsync(cancellationToken);
                throw new InventoryConflictException(
                    "Dữ liệu tồn kho vừa thay đổi bởi giao dịch khác. Vui lòng tải lại và thử lại.");
            }

            _context.InventoryLogs.Add(new InventoryLog
            {
                BookId = bookId,
                ChangeQty = changeQty,
                QuantityOnHandChange = changeQty,
                QuantityReservedChange = 0,
                Reason = ReasonAdjust,
                OrderId = null,
                CreatedBy = actorUserId,
                CreatedAt = now
            });

            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }

        return await GetInventoryItemByBookIdAsync(bookId, cancellationToken);
    }

    public async Task<InventoryItemDto> UpdateLowStockThresholdAsync(
        int bookId,
        UpdateLowStockThresholdDto dto,
        CancellationToken cancellationToken = default)
    {
        if (bookId <= 0)
            throw new InventoryValidationException("BookId phải là số nguyên dương.");

        if (dto == null)
            throw new InventoryValidationException("Dữ liệu ngưỡng cảnh báo không được để trống.");

        if (dto.LowStockThreshold < 0)
            throw new InventoryValidationException("Ngưỡng cảnh báo tồn kho thấp phải lớn hơn hoặc bằng 0.");

        var rowsAffected = await _context.Inventory
            .Where(i => i.BookId == bookId)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(i => i.LowStockThreshold, dto.LowStockThreshold)
                .SetProperty(i => i.UpdatedAt, DateTime.UtcNow), cancellationToken);

        if (rowsAffected == 0)
            throw new InventoryNotFoundException($"Không tìm thấy dữ liệu tồn kho cho sách ID {bookId}.");

        return await GetInventoryItemByBookIdAsync(bookId, cancellationToken);
    }

    // ── Private Helpers ─────────────────────────────────────────────────────

    private async Task<InventoryItemDto> GetInventoryItemByBookIdAsync(
        int bookId,
        CancellationToken cancellationToken)
    {
        var item = await _context.Inventory
            .AsNoTracking()
            .Where(i => i.BookId == bookId)
            .Select(i => new InventoryItemDto
            {
                BookId = i.BookId,
                Title = i.Book.Title,
                ISBN = i.Book.ISBN,
                CoverImageUrl = i.Book.CoverImageUrl,
                CategoryId = i.Book.CategoryId,
                CategoryName = i.Book.Category.Name,
                BookStatus = i.Book.Status,
                QuantityOnHand = i.QuantityOnHand,
                QuantityReserved = i.QuantityReserved,
                AvailableStock = i.QuantityOnHand > i.QuantityReserved
                    ? i.QuantityOnHand - i.QuantityReserved
                    : 0,
                LowStockThreshold = i.LowStockThreshold,
                IsLowStock = i.QuantityOnHand > i.QuantityReserved &&
                             (i.QuantityOnHand - i.QuantityReserved) <= i.LowStockThreshold,
                UpdatedAt = i.UpdatedAt
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (item == null)
            throw new InventoryNotFoundException($"Không tìm thấy dữ liệu tồn kho cho sách ID {bookId}.");

        return item;
    }
}
