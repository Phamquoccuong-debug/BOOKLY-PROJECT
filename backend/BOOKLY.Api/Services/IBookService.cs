using BOOKLY.Api.DTOs.Books;
using BOOKLY.Api.DTOs.Common;

namespace BOOKLY.Api.Services;

/// <summary>
/// Service interface defining public storefront and administrative business operations for Books.
/// </summary>
public interface IBookService
{
    // ── Public Storefront Operations ────────────────────────────────────────

    /// <summary>
    /// Retrieves a paginated list of active books in active categories for the storefront.
    /// Supports keyword search, category filtering, and sorting.
    /// </summary>
    Task<PagedResultDto<BookListItemDto>> GetPublicBooksAsync(
        BookQueryParams query,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Retrieves full public details of an active book in an active category by ID.
    /// Throws BookNotFoundException if the book does not exist, is hidden, or its category is inactive.
    /// </summary>
    Task<BookDetailDto> GetPublicBookByIdAsync(
        int id,
        CancellationToken cancellationToken = default);

    // ── Admin & Staff Management Operations ─────────────────────────────────

    /// <summary>
    /// Retrieves a paginated list of all books (ACTIVE and HIDDEN) for Staff/Admin management.
    /// </summary>
    Task<PagedResultDto<BookManagementDto>> GetAdminBooksAsync(
        AdminBookQueryParams query,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Retrieves full management details of a book (ACTIVE or HIDDEN) by ID.
    /// Throws BookNotFoundException if the book does not exist.
    /// </summary>
    Task<BookManagementDto> GetAdminBookByIdAsync(
        int id,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Creates a new book with ACTIVE status, associated BookAuthors, and default Inventory in one transaction.
    /// Intended for Admin use only (enforced at Controller).
    /// </summary>
    Task<BookManagementDto> CreateBookAsync(
        CreateBookDto dto,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Updates basic book metadata (Title, ISBN, Description, Publisher, Authors, CoverImageUrl, Year, Pages).
    /// Preserves Price, CategoryId, Status, and Inventory. Intended for Staff and Admin.
    /// </summary>
    Task<BookManagementDto> UpdateBookBasicAsync(
        int id,
        UpdateBookBasicDto dto,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Updates full book details including Price and CategoryId.
    /// Preserves Status and Inventory. Intended for Admin use only (enforced at Controller).
    /// </summary>
    Task<BookManagementDto> UpdateBookByAdminAsync(
        int id,
        UpdateBookDto dto,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Updates a book's visibility status ('ACTIVE' or 'HIDDEN').
    /// Intended for Admin use only (enforced at Controller).
    /// </summary>
    Task<BookManagementDto> UpdateBookStatusAsync(
        int id,
        UpdateBookStatusDto dto,
        CancellationToken cancellationToken = default);
}
