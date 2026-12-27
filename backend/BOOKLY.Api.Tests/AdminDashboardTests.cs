using System.Reflection;
using BOOKLY.Api.Constants;
using BOOKLY.Api.Controllers;
using Microsoft.AspNetCore.Authorization;

namespace BOOKLY.Api.Tests;

public class AdminDashboardTests
{
    [Fact]
    public void AdminDashboardController_RequiresStaffOrAdminPolicy()
    {
        var authorize = typeof(AdminDashboardController).GetCustomAttribute<AuthorizeAttribute>();
        Assert.NotNull(authorize);
        Assert.Equal(AppPolicies.RequireStaffOrAdmin, authorize!.Policy);
    }

    [Fact]
    public void BuildDailyRevenueSeries_GroupsByVietnamDateAndFillsMissingDaysWithZero()
    {
        // 2026-12-25 18:00 UTC == 2026-12-26 01:00 UTC+7
        // 2026-12-26 10:00 UTC == 2026-12-26 17:00 UTC+7
        var sampleOrders = new List<(DateTime CreatedAtUtc, long TotalAmount)>
        {
            (new DateTime(2026, 12, 25, 18, 0, 0, DateTimeKind.Utc), 150_000),
            (new DateTime(2026, 12, 26, 10, 0, 0, DateTimeKind.Utc), 200_000),
            (new DateTime(2026, 12, 24, 5, 0, 0, DateTimeKind.Utc), 90_000)
        };

        var series = AdminDashboardController.BuildDailyRevenueSeries(
            sampleOrders,
            new DateTime(2026, 12, 24),
            4);

        Assert.Equal(4, series.Count);
        Assert.Equal("2026-12-24", series[0].Date);
        Assert.Equal(90_000, series[0].Revenue);
        Assert.Equal(1, series[0].OrderCount);

        Assert.Equal("2026-12-25", series[1].Date);
        Assert.Equal(0, series[1].Revenue);
        Assert.Equal(0, series[1].OrderCount);

        Assert.Equal("2026-12-26", series[2].Date);
        Assert.Equal(350_000, series[2].Revenue);
        Assert.Equal(2, series[2].OrderCount);

        Assert.Equal("2026-12-27", series[3].Date);
        Assert.Equal(0, series[3].Revenue);
        Assert.Equal(0, series[3].OrderCount);
    }
}
