using System.Net;
using System.Reflection;
using BOOKLY.Api.Controllers;
using BOOKLY.Api.Data;
using BOOKLY.Api.DTOs.Inventory;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace BOOKLY.Api.Tests;

public class P0HardeningTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public P0HardeningTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Theory]
    [InlineData(nameof(AdminCategoriesController.Create))]
    [InlineData(nameof(AdminCategoriesController.Update))]
    [InlineData(nameof(AdminCategoriesController.UpdateStatus))]
    public void AdminCategoriesController_MutatingActions_RequireAntiForgeryToken(string actionName)
    {
        var method = typeof(AdminCategoriesController).GetMethod(actionName);
        Assert.NotNull(method);

        var hasAntiforgery = method!.GetCustomAttribute<ValidateAntiForgeryTokenAttribute>() != null;
        Assert.True(hasAntiforgery, $"{actionName} must be decorated with [ValidateAntiForgeryToken].");
    }

    [Fact]
    public void ApplicationDbContext_AllDateTimeProperties_UseUtcValueConverter()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

        var dateTimeProperties = db.Model.GetEntityTypes()
            .SelectMany(e => e.GetProperties())
            .Where(p => p.ClrType == typeof(DateTime) || p.ClrType == typeof(DateTime?))
            .ToList();

        Assert.NotEmpty(dateTimeProperties);

        foreach (var prop in dateTimeProperties)
        {
            var converter = prop.GetValueConverter();
            Assert.NotNull(converter);

            var unspecified = new DateTime(2026, 12, 27, 8, 0, 0, DateTimeKind.Unspecified);
            var convertedFromProvider = (DateTime?)converter!.ConvertFromProvider(unspecified);
            Assert.NotNull(convertedFromProvider);
            Assert.Equal(DateTimeKind.Utc, convertedFromProvider!.Value.Kind);
        }
    }

    [Fact]
    public void InventoryLogDto_ExposesQuantityOnHandAndReservedChangeFields()
    {
        var dto = new InventoryLogDto
        {
            ChangeQty = 0,
            QuantityOnHandChange = 0,
            QuantityReservedChange = 2
        };

        Assert.Equal(0, dto.QuantityOnHandChange);
        Assert.Equal(2, dto.QuantityReservedChange);
    }

    [Fact]
    public async Task SwaggerJson_ReturnsOkInDevelopment()
    {
        var client = _factory.CreateClient();
        var response = await client.GetAsync("/swagger/v1/swagger.json");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("/api/admin/categories", body, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task CorsPolicy_AllowsConfiguredOrigin()
    {
        var client = _factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/health");
        request.Headers.Add("Origin", "http://localhost:5173");

        var response = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.TryGetValues("Access-Control-Allow-Origin", out var values));
        Assert.Contains("http://localhost:5173", values!);
    }
}
