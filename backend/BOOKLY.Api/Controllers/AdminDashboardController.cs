using BOOKLY.Api.Constants;
using BOOKLY.Api.Data;
using BOOKLY.Api.DTOs.Dashboard;
using BOOKLY.Api.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BOOKLY.Api.Controllers;

/// <summary>
/// Provides aggregated revenue, order funnel, top-selling books, and inventory alerts
/// for the Staff and Admin management dashboard.
/// </summary>
[ApiController]
[Route("api/admin/dashboard")]
[Authorize(Policy = AppPolicies.RequireStaffOrAdmin)]
public class AdminDashboardController : ControllerBase
{
    private static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);
    private readonly ApplicationDbContext _context;

    public AdminDashboardController(ApplicationDbContext context)
    {
        _context = context;
    }

    /// <summary>
    /// Returns aggregated dashboard metrics for the requested period (days = 7, 30, 90, or 0 for all-time).
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetDashboard(
        [FromQuery] int days = 30,
        CancellationToken cancellationToken = default)
    {
        var normalizedDays = days <= 0 ? 0 : Math.Clamp(days, 1, 365);
        var nowUtc = DateTime.UtcNow;
        var todayLocal = nowUtc.Add(VietnamOffset).Date;

        DateTime? periodStartUtc = normalizedDays > 0
            ? todayLocal.AddDays(-(normalizedDays - 1)).Subtract(VietnamOffset)
            : null;

        // 1. All-time completed & paid revenue
        var allTimeRevenue = await _context.Orders
            .AsNoTracking()
            .Where(o => o.OrderStatus == OrderStatus.Completed && o.PaymentStatus == PaymentStatus.Paid)
            .SumAsync(o => (long?)o.TotalAmount, cancellationToken) ?? 0L;

        // 2. Period orders projection
        var periodOrdersQuery = _context.Orders.AsNoTracking();
        if (periodStartUtc.HasValue)
        {
            periodOrdersQuery = periodOrdersQuery.Where(o => o.CreatedAt >= periodStartUtc.Value);
        }

        var periodOrders = await periodOrdersQuery
            .Select(o => new
            {
                o.TotalAmount,
                o.OrderStatus,
                o.PaymentStatus,
                o.CreatedAt
            })
            .ToListAsync(cancellationToken);

        var completedPaidOrders = periodOrders
            .Where(o => o.OrderStatus == OrderStatus.Completed && o.PaymentStatus == PaymentStatus.Paid)
            .ToList();

        var periodRevenue = completedPaidOrders.Sum(o => o.TotalAmount);
        var completedCount = completedPaidOrders.Count;
        var pendingCount = periodOrders.Count(o =>
            o.OrderStatus is OrderStatus.PendingPayment or OrderStatus.Confirmed or OrderStatus.Processing or OrderStatus.Shipping);
        var cancelledCount = periodOrders.Count(o => o.OrderStatus == OrderStatus.Cancelled);
        var averageOrderValue = completedCount > 0 ? periodRevenue / completedCount : 0L;

        // 3. Daily revenue chart series (for all-time mode, show recent 30 days on the daily bar chart)
        var seriesDays = normalizedDays == 0 ? 30 : Math.Min(normalizedDays, 30);
        var seriesStartLocal = todayLocal.AddDays(-(seriesDays - 1));

        var dailyBuckets = BuildDailyRevenueSeries(
            completedPaidOrders.Select(o => (o.CreatedAt, o.TotalAmount)),
            seriesStartLocal,
            seriesDays);

        // 4. Order status breakdown
        var orderedStatuses = new[]
        {
            OrderStatus.PendingPayment,
            OrderStatus.Confirmed,
            OrderStatus.Processing,
            OrderStatus.Shipping,
            OrderStatus.Completed,
            OrderStatus.Cancelled
        };

        var statusBreakdown = orderedStatuses
            .Select(status =>
            {
                var matching = periodOrders.Where(o => o.OrderStatus == status).ToList();
                return new OrderStatusBreakdownDto
                {
                    Status = ToOrderStatusCode(status),
                    Count = matching.Count,
                    TotalAmount = matching.Sum(o => o.TotalAmount)
                };
            })
            .ToList();

        // 5. Total books sold & top 10 best-selling books in selected period
        var soldItemsQuery = _context.OrderItems
            .AsNoTracking()
            .Where(i => i.Order.OrderStatus == OrderStatus.Completed && i.Order.PaymentStatus == PaymentStatus.Paid);

        if (periodStartUtc.HasValue)
        {
            soldItemsQuery = soldItemsQuery.Where(i => i.Order.CreatedAt >= periodStartUtc.Value);
        }

        var totalBooksSold = await soldItemsQuery
            .SumAsync(i => (long?)i.Quantity, cancellationToken) ?? 0L;

        var topAggregates = await soldItemsQuery
            .GroupBy(i => i.BookId)
            .Select(g => new
            {
                BookId = g.Key,
                QuantitySold = g.Sum(x => (long)x.Quantity),
                Revenue = g.Sum(x => x.LineTotal)
            })
            .OrderByDescending(x => x.QuantitySold)
            .ThenByDescending(x => x.Revenue)
            .Take(10)
            .ToListAsync(cancellationToken);

        var topBookIds = topAggregates.Select(x => x.BookId).ToList();
        var topBookMeta = topBookIds.Count == 0
            ? new Dictionary<int, (string Title, string? CoverImageUrl, string CategoryName, long Price, int AvailableStock)>()
            : (await _context.Books
                .AsNoTracking()
                .Where(b => topBookIds.Contains(b.Id))
                .Select(b => new
                {
                    b.Id,
                    b.Title,
                    b.CoverImageUrl,
                    CategoryName = b.Category.Name,
                    b.Price,
                    AvailableStock = (b.Inventory != null && b.Inventory.QuantityOnHand > b.Inventory.QuantityReserved)
                        ? b.Inventory.QuantityOnHand - b.Inventory.QuantityReserved
                        : 0
                })
                .ToListAsync(cancellationToken))
                .ToDictionary(
                    b => b.Id,
                    b => (b.Title, b.CoverImageUrl, b.CategoryName, b.Price, b.AvailableStock));

        var topSellingBooks = topAggregates
            .Select(agg =>
            {
                var hasMeta = topBookMeta.TryGetValue(agg.BookId, out var meta);
                return new TopSellingBookDto
                {
                    BookId = agg.BookId,
                    Title = hasMeta ? meta.Title : $"Sách #{agg.BookId}",
                    CoverImageUrl = hasMeta ? meta.CoverImageUrl : null,
                    CategoryName = hasMeta ? meta.CategoryName : "Đang cập nhật",
                    Price = hasMeta ? meta.Price : 0,
                    QuantitySold = agg.QuantitySold,
                    Revenue = agg.Revenue,
                    AvailableStock = hasMeta ? meta.AvailableStock : 0
                };
            })
            .ToList();

        // 6. Catalog, Inventory Alerts, and User counts
        var activeBooksCount = await _context.Books
            .AsNoTracking()
            .CountAsync(b => b.Status == "ACTIVE", cancellationToken);

        var lowStockQuery = _context.Books
            .AsNoTracking()
            .Where(b =>
                b.Status == "ACTIVE" &&
                b.Inventory != null &&
                (b.Inventory.QuantityOnHand - b.Inventory.QuantityReserved) <= b.Inventory.LowStockThreshold);

        var lowStockBooksCount = await lowStockQuery.CountAsync(cancellationToken);

        var lowStockBooks = await lowStockQuery
            .OrderBy(b => b.Inventory!.QuantityOnHand - b.Inventory!.QuantityReserved)
            .ThenBy(b => b.Title)
            .Take(6)
            .Select(b => new LowStockBookAlertDto
            {
                BookId = b.Id,
                Title = b.Title,
                CategoryName = b.Category.Name,
                AvailableStock = b.Inventory!.QuantityOnHand > b.Inventory.QuantityReserved
                    ? b.Inventory.QuantityOnHand - b.Inventory.QuantityReserved
                    : 0,
                LowStockThreshold = b.Inventory.LowStockThreshold
            })
            .ToListAsync(cancellationToken);

        var totalUsersCount = await _context.Users
            .AsNoTracking()
            .CountAsync(cancellationToken);

        // 7. Recent orders
        var recentOrderRows = await _context.Orders
            .AsNoTracking()
            .OrderByDescending(o => o.CreatedAt)
            .Take(5)
            .Select(o => new
            {
                o.Id,
                o.OrderCode,
                o.ReceiverName,
                o.TotalAmount,
                o.OrderStatus,
                o.PaymentStatus,
                o.CreatedAt
            })
            .ToListAsync(cancellationToken);

        var recentOrders = recentOrderRows
            .Select(o => new DashboardRecentOrderDto
            {
                Id = o.Id,
                OrderCode = o.OrderCode,
                ReceiverName = o.ReceiverName,
                TotalAmount = o.TotalAmount,
                OrderStatus = ToOrderStatusCode(o.OrderStatus),
                PaymentStatus = ToPaymentStatusCode(o.PaymentStatus),
                CreatedAt = o.CreatedAt
            })
            .ToList();

        return Ok(new AdminDashboardDto
        {
            PeriodDays = normalizedDays,
            GeneratedAt = nowUtc,
            Summary = new DashboardSummaryDto
            {
                PeriodRevenue = periodRevenue,
                AllTimeRevenue = allTimeRevenue,
                TotalOrders = periodOrders.Count,
                CompletedOrders = completedCount,
                PendingOrders = pendingCount,
                CancelledOrders = cancelledCount,
                AverageOrderValue = averageOrderValue,
                TotalBooksSold = totalBooksSold,
                ActiveBooksCount = activeBooksCount,
                LowStockBooksCount = lowStockBooksCount,
                TotalUsersCount = totalUsersCount
            },
            RevenueSeries = dailyBuckets,
            StatusBreakdown = statusBreakdown,
            TopSellingBooks = topSellingBooks,
            LowStockBooks = lowStockBooks,
            RecentOrders = recentOrders
        });
    }

    public static List<RevenuePointDto> BuildDailyRevenueSeries(
        IEnumerable<(DateTime CreatedAtUtc, long TotalAmount)> completedOrders,
        DateTime startDateLocal,
        int dayCount)
    {
        var grouped = completedOrders
            .GroupBy(o => o.CreatedAtUtc.Add(VietnamOffset).Date)
            .ToDictionary(
                g => g.Key,
                g => (Revenue: g.Sum(x => x.TotalAmount), Count: g.Count()));

        var points = new List<RevenuePointDto>(dayCount);
        for (var i = 0; i < dayCount; i++)
        {
            var day = startDateLocal.AddDays(i);
            grouped.TryGetValue(day, out var bucket);
            points.Add(new RevenuePointDto
            {
                Date = day.ToString("yyyy-MM-dd"),
                Label = day.ToString("dd/MM"),
                Revenue = bucket.Revenue,
                OrderCount = bucket.Count
            });
        }

        return points;
    }

    private static string ToOrderStatusCode(OrderStatus status) => status switch
    {
        OrderStatus.PendingPayment => "PENDING_PAYMENT",
        OrderStatus.Confirmed => "CONFIRMED",
        OrderStatus.Processing => "PROCESSING",
        OrderStatus.Shipping => "SHIPPING",
        OrderStatus.Completed => "COMPLETED",
        OrderStatus.Cancelled => "CANCELLED",
        _ => status.ToString().ToUpperInvariant()
    };

    private static string ToPaymentStatusCode(PaymentStatus status) => status switch
    {
        PaymentStatus.Pending => "PENDING",
        PaymentStatus.Paid => "PAID",
        PaymentStatus.Failed => "FAILED",
        PaymentStatus.Cancelled => "CANCELLED",
        PaymentStatus.Expired => "EXPIRED",
        _ => status.ToString().ToUpperInvariant()
    };
}
