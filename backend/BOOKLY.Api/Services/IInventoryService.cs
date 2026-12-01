using BOOKLY.Api.DTOs.Common;
using BOOKLY.Api.DTOs.Inventory;

namespace BOOKLY.Api.Services;

/// <summary>
/// Service interface defining warehouse inventory management operations for Staff and Admin.
/// </summary>
public interface IInventoryService
{
    /// <summary>
    /// Retrieves a paginated list of inventory items with search, category filter, and stock status filter.
    /// </summary>
    Task<PagedResultDto<InventoryItemDto>> GetInventoryListAsync(
        InventoryQueryParams query,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Retrieves paginated inventory transaction logs for a specific book,
    /// ordered by CreatedAt descending then Id descending.
    /// </summary>
    Task<PagedResultDto<InventoryLogDto>> GetInventoryLogsAsync(
        int bookId,
        int page = 1,
        int pageSize = 20,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Atomically imports additional stock (QuantityOnHand += ImportQuantity) and records an IMPORT log.
    /// </summary>
    Task<InventoryItemDto> ImportInventoryAsync(
        int bookId,
        ImportInventoryDto dto,
        int actorUserId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Atomically adjusts QuantityOnHand to match physical stocktake (NewQuantityOnHand)
    /// while enforcing NewQuantityOnHand >= QuantityReserved, and records an ADJUST log.
    /// </summary>
    Task<InventoryItemDto> AdjustInventoryAsync(
        int bookId,
        AdjustInventoryDto dto,
        int actorUserId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Updates the low-stock warning threshold without modifying stock quantities or creating a quantity log.
    /// </summary>
    Task<InventoryItemDto> UpdateLowStockThresholdAsync(
        int bookId,
        UpdateLowStockThresholdDto dto,
        CancellationToken cancellationToken = default);
}
