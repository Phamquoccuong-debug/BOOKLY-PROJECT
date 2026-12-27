namespace BOOKLY.Api.DTOs.Dashboard;

public class AdminDashboardDto
{
    public int PeriodDays { get; set; }
    public DateTime GeneratedAt { get; set; }
    public DashboardSummaryDto Summary { get; set; } = new();
    public List<RevenuePointDto> RevenueSeries { get; set; } = new();
    public List<OrderStatusBreakdownDto> StatusBreakdown { get; set; } = new();
    public List<TopSellingBookDto> TopSellingBooks { get; set; } = new();
    public List<LowStockBookAlertDto> LowStockBooks { get; set; } = new();
    public List<DashboardRecentOrderDto> RecentOrders { get; set; } = new();
}

public class DashboardSummaryDto
{
    public long PeriodRevenue { get; set; }
    public long AllTimeRevenue { get; set; }
    public int TotalOrders { get; set; }
    public int CompletedOrders { get; set; }
    public int PendingOrders { get; set; }
    public int CancelledOrders { get; set; }
    public long AverageOrderValue { get; set; }
    public long TotalBooksSold { get; set; }
    public int ActiveBooksCount { get; set; }
    public int LowStockBooksCount { get; set; }
    public int TotalUsersCount { get; set; }
}

public class RevenuePointDto
{
    public string Date { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public long Revenue { get; set; }
    public int OrderCount { get; set; }
}

public class OrderStatusBreakdownDto
{
    public string Status { get; set; } = string.Empty;
    public int Count { get; set; }
    public long TotalAmount { get; set; }
}

public class TopSellingBookDto
{
    public int BookId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? CoverImageUrl { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public long Price { get; set; }
    public long QuantitySold { get; set; }
    public long Revenue { get; set; }
    public int AvailableStock { get; set; }
}

public class LowStockBookAlertDto
{
    public int BookId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string CategoryName { get; set; } = string.Empty;
    public int AvailableStock { get; set; }
    public int LowStockThreshold { get; set; }
}

public class DashboardRecentOrderDto
{
    public long Id { get; set; }
    public string OrderCode { get; set; } = string.Empty;
    public string ReceiverName { get; set; } = string.Empty;
    public long TotalAmount { get; set; }
    public string OrderStatus { get; set; } = string.Empty;
    public string PaymentStatus { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}
