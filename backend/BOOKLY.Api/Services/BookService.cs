using BOOKLY.Api.Data;
using BOOKLY.Api.DTOs.Books;
using BOOKLY.Api.DTOs.Common;
using BOOKLY.Api.Entities;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace BOOKLY.Api.Services;

/// <summary>
/// Service implementation providing public storefront and administrative business logic for Books.
/// </summary>
public class BookService : IBookService
{
    private const string StatusActive = "ACTIVE";
    private const string StatusHidden = "HIDDEN";

    private readonly ApplicationDbContext _context;
    private readonly ILogger<BookService> _logger;

    public BookService(ApplicationDbContext context, ILogger<BookService> logger)
    {
        _context = context;
        _logger = logger;
    }

    // ── Public Storefront Operations ────────────────────────────────────────

    public async Task<PagedResultDto<BookListItemDto>> GetPublicBooksAsync(
        BookQueryParams query,
        CancellationToken cancellationToken = default)
    {
        query ??= new BookQueryParams();

        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 50);

        IQueryable<Book> booksQuery = _context.Books
            .AsNoTracking()
            .Where(b => b.Status == StatusActive && b.Category.IsActive);

        if (query.CategoryId.HasValue)
        {
            booksQuery = booksQuery.Where(b => b.CategoryId == query.CategoryId.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.CategorySlug))
        {
            var normalizedSlug = query.CategorySlug.Trim().ToLowerInvariant();
            booksQuery = booksQuery.Where(b => b.Category.Slug == normalizedSlug);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            booksQuery = booksQuery.Where(b =>
                b.Title.Contains(term) ||
                (b.ISBN != null && b.ISBN.Contains(term)) ||
                b.BookAuthors.Any(ba => ba.Author.Name.Contains(term)));
        }

        if (string.Equals(query.Sort, "best_selling", StringComparison.OrdinalIgnoreCase))
            booksQuery = booksQuery.Where(b => b.OrderItems.Any(i => i.Order.OrderStatus == OrderStatus.Completed && i.Order.PaymentStatus == PaymentStatus.Paid));

        var totalCount = await booksQuery.CountAsync(cancellationToken);

        IOrderedQueryable<Book> sortedQuery = (query.Sort?.Trim().ToLowerInvariant()) switch
        {
            "best_selling" => booksQuery.OrderByDescending(b => b.OrderItems.Where(i => i.Order.OrderStatus == OrderStatus.Completed && i.Order.PaymentStatus == PaymentStatus.Paid).Sum(i => (long?)i.Quantity) ?? 0L).ThenBy(b => b.Id),
            "title_asc" => booksQuery.OrderBy(b => b.Title).ThenBy(b => b.Id),
            "price_asc" => booksQuery.OrderBy(b => b.Price).ThenBy(b => b.Id),
            "price_desc" => booksQuery.OrderByDescending(b => b.Price).ThenBy(b => b.Id),
            _ => booksQuery.OrderByDescending(b => b.CreatedAt).ThenByDescending(b => b.Id)
        };

        var items = await sortedQuery
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(b => new BookListItemDto
            {
                Id = b.Id,
                Title = b.Title,
                Price = b.Price,
                CoverImageUrl = b.CoverImageUrl,
                CategoryId = b.CategoryId,
                CategoryName = b.Category.Name,
                CategorySlug = b.Category.Slug,
                Authors = b.BookAuthors
                    .OrderBy(ba => ba.Author.Name)
                    .Select(ba => ba.Author.Name)
                    .ToList(),
                ReviewCount = _context.BookReviews.Count(r => r.BookId == b.Id),
                AverageRating = _context.BookReviews.Where(r => r.BookId == b.Id).Average(r => (double?)r.Rating),
                SoldQuantity = b.OrderItems.Where(i => i.Order.OrderStatus == OrderStatus.Completed && i.Order.PaymentStatus == PaymentStatus.Paid).Sum(i => (long?)i.Quantity) ?? 0L,
                AvailableStock = (b.Inventory != null && b.Inventory.QuantityOnHand > b.Inventory.QuantityReserved)
                    ? b.Inventory.QuantityOnHand - b.Inventory.QuantityReserved
                    : 0
            })
            .ToListAsync(cancellationToken);

        return new PagedResultDto<BookListItemDto>
        {
            Items = items,
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize,
            TotalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)pageSize)
        };
    }

    public async Task<BookDetailDto> GetPublicBookByIdAsync(
        int id,
        CancellationToken cancellationToken = default)
    {
        var book = await _context.Books
            .AsNoTracking()
            .Where(b => b.Id == id && b.Status == StatusActive && b.Category.IsActive)
            .Select(b => new BookDetailDto
            {
                Id = b.Id,
                Title = b.Title,
                ISBN = b.ISBN,
                Description = b.Description,
                Price = b.Price,
                CoverImageUrl = b.CoverImageUrl,
                PublicationYear = b.PublicationYear,
                Pages = b.Pages,
                CategoryId = b.CategoryId,
                CategoryName = b.Category.Name,
                CategorySlug = b.Category.Slug,
                PublisherId = b.PublisherId,
                PublisherName = b.Publisher != null ? b.Publisher.Name : null,
                Authors = b.BookAuthors
                    .OrderBy(ba => ba.Author.Name)
                    .Select(ba => new AuthorSummaryDto
                    {
                        Id = ba.Author.Id,
                        Name = ba.Author.Name
                    })
                    .ToList(),
                ReviewCount = _context.BookReviews.Count(r => r.BookId == b.Id),
                AverageRating = _context.BookReviews.Where(r => r.BookId == b.Id).Average(r => (double?)r.Rating),
                SoldQuantity = b.OrderItems.Where(i => i.Order.OrderStatus == OrderStatus.Completed && i.Order.PaymentStatus == PaymentStatus.Paid).Sum(i => (long?)i.Quantity) ?? 0L,
                AvailableStock = (b.Inventory != null && b.Inventory.QuantityOnHand > b.Inventory.QuantityReserved)
                    ? b.Inventory.QuantityOnHand - b.Inventory.QuantityReserved
                    : 0,
                HasPreview = b.PreviewPages.Any(),
                PreviewPageCount = b.PreviewPages.Count,
                CreatedAt = b.CreatedAt,
                UpdatedAt = b.UpdatedAt
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (book == null)
        {
            throw new BookNotFoundException($"Không tìm thấy sách đang hoạt động với ID {id}.");
        }

        return book;
    }

    // ── Admin & Staff Management Operations ─────────────────────────────────

    public async Task<PagedResultDto<BookManagementDto>> GetAdminBooksAsync(
        AdminBookQueryParams query,
        CancellationToken cancellationToken = default)
    {
        query ??= new AdminBookQueryParams();

        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 50);

        IQueryable<Book> booksQuery = _context.Books.AsNoTracking();

        if (query.CategoryId.HasValue)
        {
            booksQuery = booksQuery.Where(b => b.CategoryId == query.CategoryId.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            var normalizedStatus = query.Status.Trim().ToUpperInvariant();
            if (normalizedStatus != StatusActive && normalizedStatus != StatusHidden)
            {
                throw new BookValidationException("Trạng thái lọc chỉ chấp nhận 'ACTIVE' hoặc 'HIDDEN'.");
            }
            booksQuery = booksQuery.Where(b => b.Status == normalizedStatus);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            booksQuery = booksQuery.Where(b =>
                b.Title.Contains(term) ||
                (b.ISBN != null && b.ISBN.Contains(term)) ||
                b.BookAuthors.Any(ba => ba.Author.Name.Contains(term)));
        }

        var totalCount = await booksQuery.CountAsync(cancellationToken);

        var items = await booksQuery
            .OrderByDescending(b => b.UpdatedAt)
            .ThenByDescending(b => b.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(b => new BookManagementDto
            {
                Id = b.Id,
                Title = b.Title,
                ISBN = b.ISBN,
                Description = b.Description,
                Price = b.Price,
                CategoryId = b.CategoryId,
                CategoryName = b.Category.Name,
                PublisherId = b.PublisherId,
                PublisherName = b.Publisher != null ? b.Publisher.Name : null,
                AuthorIds = b.BookAuthors
                    .OrderBy(ba => ba.Author.Name)
                    .Select(ba => ba.AuthorId)
                    .ToList(),
                Authors = b.BookAuthors
                    .OrderBy(ba => ba.Author.Name)
                    .Select(ba => new AuthorSummaryDto
                    {
                        Id = ba.Author.Id,
                        Name = ba.Author.Name
                    })
                    .ToList(),
                CoverImageUrl = b.CoverImageUrl,
                PublicationYear = b.PublicationYear,
                Pages = b.Pages,
                Status = b.Status,
                QuantityOnHand = b.Inventory != null ? b.Inventory.QuantityOnHand : 0,
                QuantityReserved = b.Inventory != null ? b.Inventory.QuantityReserved : 0,
                AvailableStock = (b.Inventory != null && b.Inventory.QuantityOnHand > b.Inventory.QuantityReserved)
                    ? b.Inventory.QuantityOnHand - b.Inventory.QuantityReserved
                    : 0,
                HasPreview = b.PreviewPages.Any(),
                PreviewPageCount = b.PreviewPages.Count,
                CreatedAt = b.CreatedAt,
                UpdatedAt = b.UpdatedAt
            })
            .ToListAsync(cancellationToken);

        return new PagedResultDto<BookManagementDto>
        {
            Items = items,
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize,
            TotalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)pageSize)
        };
    }

    public async Task<BookManagementDto> GetAdminBookByIdAsync(
        int id,
        CancellationToken cancellationToken = default)
    {
        var book = await _context.Books
            .AsNoTracking()
            .Where(b => b.Id == id)
            .Select(b => new BookManagementDto
            {
                Id = b.Id,
                Title = b.Title,
                ISBN = b.ISBN,
                Description = b.Description,
                Price = b.Price,
                CategoryId = b.CategoryId,
                CategoryName = b.Category.Name,
                PublisherId = b.PublisherId,
                PublisherName = b.Publisher != null ? b.Publisher.Name : null,
                AuthorIds = b.BookAuthors
                    .OrderBy(ba => ba.Author.Name)
                    .Select(ba => ba.AuthorId)
                    .ToList(),
                Authors = b.BookAuthors
                    .OrderBy(ba => ba.Author.Name)
                    .Select(ba => new AuthorSummaryDto
                    {
                        Id = ba.Author.Id,
                        Name = ba.Author.Name
                    })
                    .ToList(),
                CoverImageUrl = b.CoverImageUrl,
                PublicationYear = b.PublicationYear,
                Pages = b.Pages,
                Status = b.Status,
                QuantityOnHand = b.Inventory != null ? b.Inventory.QuantityOnHand : 0,
                QuantityReserved = b.Inventory != null ? b.Inventory.QuantityReserved : 0,
                AvailableStock = (b.Inventory != null && b.Inventory.QuantityOnHand > b.Inventory.QuantityReserved)
                    ? b.Inventory.QuantityOnHand - b.Inventory.QuantityReserved
                    : 0,
                HasPreview = b.PreviewPages.Any(),
                PreviewPageCount = b.PreviewPages.Count,
                CreatedAt = b.CreatedAt,
                UpdatedAt = b.UpdatedAt
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (book == null)
        {
            throw new BookNotFoundException($"Không tìm thấy sách với ID {id}.");
        }

        return book;
    }

    public async Task<BookManagementDto> CreateBookAsync(
        CreateBookDto dto,
        CancellationToken cancellationToken = default)
    {
        if (dto == null)
            throw new BookValidationException("Dữ liệu sách không được để trống.");

        var trimmedTitle = NormalizeAndValidateTitle(dto.Title);
        var normalizedIsbn = NormalizeAndValidateIsbn(dto.ISBN);
        var normalizedCoverUrl = NormalizeAndValidateCoverUrl(dto.CoverImageUrl);
        ValidatePrice(dto.Price);
        ValidateOptionalNumbers(dto.PublicationYear, dto.Pages);

        await EnsureCategoryExistsAsync(dto.CategoryId, cancellationToken);
        await EnsureIsbnUniqueAsync(normalizedIsbn, null, cancellationToken);

        var now = DateTime.UtcNow;
        Book book;

        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var resolvedPublisherId = await ResolvePublisherIdAsync(
                dto.PublisherId,
                dto.PublisherName,
                now,
                cancellationToken);
            var validAuthorIds = await ResolveAuthorIdsAsync(
                dto.AuthorIds,
                dto.AuthorNames,
                now,
                cancellationToken);

            book = new Book
            {
                Title = trimmedTitle,
                ISBN = normalizedIsbn,
                Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim(),
                Price = dto.Price,
                CategoryId = dto.CategoryId,
                PublisherId = resolvedPublisherId,
                CoverImageUrl = normalizedCoverUrl,
                PublicationYear = dto.PublicationYear,
                Pages = dto.Pages,
                Status = StatusActive,
                CreatedAt = now,
                UpdatedAt = now,
                Inventory = new Inventory
                {
                    QuantityOnHand = 0,
                    QuantityReserved = 0,
                    LowStockThreshold = 5,
                    UpdatedAt = now
                },
                BookAuthors = validAuthorIds
                    .Select(authorId => new BookAuthor { AuthorId = authorId })
                    .ToList()
            };

            _context.Books.Add(book);
            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }
        catch (DbUpdateException ex)
        {
            await transaction.RollbackAsync(cancellationToken);
            if (IsIsbnUniqueConstraintViolation(ex))
            {
                _logger.LogWarning("Race condition detected on book ISBN '{ISBN}'", normalizedIsbn);
                throw new BookConflictException($"ISBN '{normalizedIsbn}' đã tồn tại trong hệ thống.");
            }
            throw;
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }

        return await GetAdminBookByIdAsync(book.Id, cancellationToken);
    }

    public async Task<BookManagementDto> UpdateBookBasicAsync(
        int id,
        UpdateBookBasicDto dto,
        CancellationToken cancellationToken = default)
    {
        if (dto == null)
            throw new BookValidationException("Dữ liệu cập nhật sách không được để trống.");

        var book = await _context.Books
            .Include(b => b.BookAuthors)
            .FirstOrDefaultAsync(b => b.Id == id, cancellationToken);

        if (book == null)
            throw new BookNotFoundException($"Không tìm thấy sách với ID {id}.");

        var trimmedTitle = NormalizeAndValidateTitle(dto.Title);
        var normalizedIsbn = NormalizeAndValidateIsbn(dto.ISBN);
        var normalizedCoverUrl = NormalizeAndValidateCoverUrl(dto.CoverImageUrl);
        ValidateOptionalNumbers(dto.PublicationYear, dto.Pages);

        await EnsureIsbnUniqueAsync(normalizedIsbn, id, cancellationToken);

        var now = DateTime.UtcNow;
        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var resolvedPublisherId = await ResolvePublisherIdAsync(
                dto.PublisherId,
                dto.PublisherName,
                now,
                cancellationToken);
            var validAuthorIds = await ResolveAuthorIdsAsync(
                dto.AuthorIds,
                dto.AuthorNames,
                now,
                cancellationToken);

            ApplyBasicFields(
                book,
                trimmedTitle,
                normalizedIsbn,
                dto.Description,
                resolvedPublisherId,
                normalizedCoverUrl,
                dto.PublicationYear,
                dto.Pages,
                now);

            SyncBookAuthors(book, validAuthorIds);

            await SaveBookUpdateAsync(id, normalizedIsbn, cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }

        return await GetAdminBookByIdAsync(id, cancellationToken);
    }

    public async Task<BookManagementDto> UpdateBookByAdminAsync(
        int id,
        UpdateBookDto dto,
        CancellationToken cancellationToken = default)
    {
        if (dto == null)
            throw new BookValidationException("Dữ liệu cập nhật sách không được để trống.");

        var book = await _context.Books
            .Include(b => b.BookAuthors)
            .FirstOrDefaultAsync(b => b.Id == id, cancellationToken);

        if (book == null)
            throw new BookNotFoundException($"Không tìm thấy sách với ID {id}.");

        var trimmedTitle = NormalizeAndValidateTitle(dto.Title);
        var normalizedIsbn = NormalizeAndValidateIsbn(dto.ISBN);
        var normalizedCoverUrl = NormalizeAndValidateCoverUrl(dto.CoverImageUrl);
        ValidatePrice(dto.Price);
        ValidateOptionalNumbers(dto.PublicationYear, dto.Pages);

        await EnsureCategoryExistsAsync(dto.CategoryId, cancellationToken);
        await EnsureIsbnUniqueAsync(normalizedIsbn, id, cancellationToken);

        var now = DateTime.UtcNow;
        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var resolvedPublisherId = await ResolvePublisherIdAsync(
                dto.PublisherId,
                dto.PublisherName,
                now,
                cancellationToken);
            var validAuthorIds = await ResolveAuthorIdsAsync(
                dto.AuthorIds,
                dto.AuthorNames,
                now,
                cancellationToken);

            ApplyBasicFields(
                book,
                trimmedTitle,
                normalizedIsbn,
                dto.Description,
                resolvedPublisherId,
                normalizedCoverUrl,
                dto.PublicationYear,
                dto.Pages,
                now);

            // Admin-only editable fields (Status and Inventory remain untouched here)
            book.Price = dto.Price;
            book.CategoryId = dto.CategoryId;

            SyncBookAuthors(book, validAuthorIds);

            await SaveBookUpdateAsync(id, normalizedIsbn, cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken);
            throw;
        }

        return await GetAdminBookByIdAsync(id, cancellationToken);
    }

    public async Task<BookManagementDto> UpdateBookStatusAsync(
        int id,
        UpdateBookStatusDto dto,
        CancellationToken cancellationToken = default)
    {
        if (dto == null || string.IsNullOrWhiteSpace(dto.Status))
            throw new BookValidationException("Trạng thái sách là bắt buộc.");

        var normalizedStatus = dto.Status.Trim().ToUpperInvariant();
        if (normalizedStatus != StatusActive && normalizedStatus != StatusHidden)
            throw new BookValidationException("Trạng thái sách chỉ chấp nhận 'ACTIVE' hoặc 'HIDDEN'.");

        var book = await _context.Books.FirstOrDefaultAsync(b => b.Id == id, cancellationToken);
        if (book == null)
            throw new BookNotFoundException($"Không tìm thấy sách với ID {id}.");

        book.Status = normalizedStatus;
        book.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync(cancellationToken);

        return await GetAdminBookByIdAsync(id, cancellationToken);
    }

    // ── Private Validation & Helper Methods ─────────────────────────────────

    private static string NormalizeAndValidateTitle(string? title)
    {
        var trimmed = title?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(trimmed))
            throw new BookValidationException("Tên sách không được để trống.");

        if (trimmed.Length > 255)
            throw new BookValidationException("Tên sách tối đa 255 ký tự.");

        return trimmed;
    }

    private static string? NormalizeAndValidateIsbn(string? isbn)
    {
        if (string.IsNullOrWhiteSpace(isbn))
            return null;

        var trimmed = isbn.Trim();
        if (trimmed.Length > 20)
            throw new BookValidationException("ISBN tối đa 20 ký tự.");

        return trimmed;
    }

    private static string? NormalizeAndValidateCoverUrl(string? coverImageUrl)
    {
        if (string.IsNullOrWhiteSpace(coverImageUrl))
            return null;

        var trimmed = coverImageUrl.Trim();
        if (trimmed.Length > 1000)
            throw new BookValidationException("Đường dẫn ảnh bìa tối đa 1000 ký tự.");

        return trimmed;
    }

    private static void ValidatePrice(long price)
    {
        if (price < 0)
            throw new BookValidationException("Giá bán phải lớn hơn hoặc bằng 0.");
    }

    private static void ValidateOptionalNumbers(short? publicationYear, int? pages)
    {
        if (publicationYear.HasValue && (publicationYear.Value < 1000 || publicationYear.Value > 2100))
            throw new BookValidationException("Năm xuất bản phải từ 1000 đến 2100.");

        if (pages.HasValue && pages.Value <= 0)
            throw new BookValidationException("Số trang phải lớn hơn 0.");
    }

    private async Task EnsureCategoryExistsAsync(int categoryId, CancellationToken cancellationToken)
    {
        if (categoryId <= 0)
            throw new BookValidationException("CategoryId phải là số nguyên dương.");

        var exists = await _context.Categories.AnyAsync(c => c.Id == categoryId, cancellationToken);
        if (!exists)
            throw new BookValidationException($"Danh mục với ID {categoryId} không tồn tại.");
    }

    private async Task<int?> ResolvePublisherIdAsync(
        int? publisherId,
        string? publisherName,
        DateTime utcNow,
        CancellationToken cancellationToken)
    {
        if (publisherId.HasValue)
        {
            await EnsurePublisherExistsAsync(publisherId, cancellationToken);
            return publisherId.Value;
        }

        var normalizedName = NormalizeLookupName(publisherName);
        if (normalizedName == null)
        {
            return null;
        }

        if (normalizedName.Length > 150)
        {
            throw new BookValidationException("Tên nhà xuất bản tối đa 150 ký tự.");
        }

        var existingPublisher = await _context.Publishers
            .AsNoTracking()
            .Where(p => p.Name == normalizedName)
            .Select(p => new { p.Id, p.Name })
            .ToListAsync(cancellationToken);

        var matched = existingPublisher.FirstOrDefault(p =>
            string.Equals(NormalizeLookupName(p.Name), normalizedName, StringComparison.OrdinalIgnoreCase));

        if (matched != null)
        {
            return matched.Id;
        }

        // Fallback scan for names that differ only by extra whitespace or casing
        var allPublishers = await _context.Publishers
            .AsNoTracking()
            .Select(p => new { p.Id, p.Name })
            .ToListAsync(cancellationToken);

        var normalizedMatch = allPublishers.FirstOrDefault(p =>
            string.Equals(NormalizeLookupName(p.Name), normalizedName, StringComparison.OrdinalIgnoreCase));

        if (normalizedMatch != null)
        {
            return normalizedMatch.Id;
        }

        var createdPublisher = new Publisher
        {
            Name = normalizedName,
            CreatedAt = utcNow
        };

        _context.Publishers.Add(createdPublisher);
        await _context.SaveChangesAsync(cancellationToken);
        return createdPublisher.Id;
    }

    private async Task<List<int>> ResolveAuthorIdsAsync(
        List<int>? authorIds,
        List<string>? authorNames,
        DateTime utcNow,
        CancellationToken cancellationToken)
    {
        var resolvedIds = await ValidateAndVerifyAuthorIdsAsync(authorIds, cancellationToken);

        var normalizedNames = NormalizeUniqueLookupNames(authorNames, "Tên tác giả", 150);
        if (normalizedNames.Count == 0)
        {
            return resolvedIds;
        }

        var existingAuthors = await _context.Authors
            .AsNoTracking()
            .Select(a => new { a.Id, a.Name })
            .ToListAsync(cancellationToken);

        var existingByName = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        foreach (var existing in existingAuthors)
        {
            var normalizedExisting = NormalizeLookupName(existing.Name);
            if (normalizedExisting != null && !existingByName.ContainsKey(normalizedExisting))
            {
                existingByName[normalizedExisting] = existing.Id;
            }
        }

        var newAuthors = new List<Author>();
        foreach (var name in normalizedNames)
        {
            if (existingByName.TryGetValue(name, out var existingId))
            {
                resolvedIds.Add(existingId);
            }
            else
            {
                var createdAuthor = new Author
                {
                    Name = name,
                    CreatedAt = utcNow
                };
                newAuthors.Add(createdAuthor);
                _context.Authors.Add(createdAuthor);
            }
        }

        if (newAuthors.Count > 0)
        {
            await _context.SaveChangesAsync(cancellationToken);
            foreach (var created in newAuthors)
            {
                resolvedIds.Add(created.Id);
            }
        }

        return resolvedIds.Distinct().ToList();
    }

    public static string? NormalizeLookupName(string? rawName)
    {
        if (string.IsNullOrWhiteSpace(rawName))
            return null;

        var parts = rawName.Trim().Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        return parts.Length == 0 ? null : string.Join(' ', parts);
    }

    public static List<string> NormalizeUniqueLookupNames(
        IEnumerable<string>? rawNames,
        string fieldLabel,
        int maxLength)
    {
        var result = new List<string>();
        if (rawNames == null)
            return result;

        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var raw in rawNames)
        {
            var normalized = NormalizeLookupName(raw);
            if (normalized == null)
                continue;

            if (normalized.Length > maxLength)
                throw new BookValidationException($"{fieldLabel} tối đa {maxLength} ký tự.");

            if (seen.Add(normalized))
            {
                result.Add(normalized);
            }
        }

        return result;
    }

    private async Task EnsurePublisherExistsAsync(int? publisherId, CancellationToken cancellationToken)
    {
        if (!publisherId.HasValue)
            return;

        if (publisherId.Value <= 0)
            throw new BookValidationException("PublisherId phải là số nguyên dương.");

        var exists = await _context.Publishers.AnyAsync(p => p.Id == publisherId.Value, cancellationToken);
        if (!exists)
            throw new BookValidationException($"Nhà xuất bản với ID {publisherId.Value} không tồn tại.");
    }

    private async Task<List<int>> ValidateAndVerifyAuthorIdsAsync(
        List<int>? authorIds,
        CancellationToken cancellationToken)
    {
        if (authorIds == null || authorIds.Count == 0)
            return new List<int>();

        if (authorIds.Any(id => id <= 0))
            throw new BookValidationException("Danh sách AuthorIds chứa ID không hợp lệ.");

        var distinctIds = authorIds.Distinct().ToList();
        if (distinctIds.Count != authorIds.Count)
            throw new BookValidationException("Danh sách AuthorIds không được chứa các ID trùng lặp.");

        var existingCount = await _context.Authors
            .CountAsync(a => distinctIds.Contains(a.Id), cancellationToken);

        if (existingCount != distinctIds.Count)
            throw new BookValidationException("Một hoặc nhiều tác giả trong danh sách AuthorIds không tồn tại.");

        return distinctIds;
    }

    private async Task EnsureIsbnUniqueAsync(
        string? normalizedIsbn,
        int? excludeBookId,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrEmpty(normalizedIsbn))
            return;

        var exists = await _context.Books.AnyAsync(
            b => b.ISBN == normalizedIsbn && (!excludeBookId.HasValue || b.Id != excludeBookId.Value),
            cancellationToken);

        if (exists)
            throw new BookConflictException($"ISBN '{normalizedIsbn}' đã tồn tại trong hệ thống.");
    }

    private static void ApplyBasicFields(
        Book book,
        string title,
        string? isbn,
        string? description,
        int? publisherId,
        string? coverImageUrl,
        short? publicationYear,
        int? pages,
        DateTime utcNow)
    {
        book.Title = title;
        book.ISBN = isbn;
        book.Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        book.PublisherId = publisherId;
        book.CoverImageUrl = coverImageUrl;
        book.PublicationYear = publicationYear;
        book.Pages = pages;
        book.UpdatedAt = utcNow;
    }

    private static void SyncBookAuthors(Book book, List<int> targetAuthorIds)
    {
        var targetSet = targetAuthorIds.ToHashSet();

        // Remove authors no longer associated
        var toRemove = book.BookAuthors
            .Where(ba => !targetSet.Contains(ba.AuthorId))
            .ToList();

        foreach (var item in toRemove)
        {
            book.BookAuthors.Remove(item);
        }

        // Add newly associated authors
        var existingSet = book.BookAuthors.Select(ba => ba.AuthorId).ToHashSet();
        foreach (var authorId in targetAuthorIds)
        {
            if (!existingSet.Contains(authorId))
            {
                book.BookAuthors.Add(new BookAuthor
                {
                    BookId = book.Id,
                    AuthorId = authorId
                });
            }
        }
    }

    private async Task SaveBookUpdateAsync(
        int bookId,
        string? normalizedIsbn,
        CancellationToken cancellationToken)
    {
        try
        {
            await _context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex)
        {
            if (IsIsbnUniqueConstraintViolation(ex))
            {
                _logger.LogWarning("Race condition detected updating book ID {BookId} with ISBN '{ISBN}'", bookId, normalizedIsbn);
                throw new BookConflictException($"ISBN '{normalizedIsbn}' đã được sử dụng bởi một cuốn sách khác.");
            }
            throw;
        }
    }

    private static bool IsIsbnUniqueConstraintViolation(DbUpdateException ex)
    {
        if (ex.InnerException is SqlException sqlEx && (sqlEx.Number == 2601 || sqlEx.Number == 2627))
        {
            return sqlEx.Message.Contains("UX_Books_ISBN", StringComparison.OrdinalIgnoreCase);
        }
        return false;
    }
}
