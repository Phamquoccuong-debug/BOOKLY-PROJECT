using System.Reflection;
using BOOKLY.Api.Constants;
using BOOKLY.Api.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BOOKLY.Api.Tests;

public class AdminUsersAndProductionHardeningTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public AdminUsersAndProductionHardeningTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public void AdminUsersController_RequiresAdminPolicyAndAntiForgeryOnMutations()
    {
        var authorize = typeof(AdminUsersController).GetCustomAttribute<AuthorizeAttribute>();
        Assert.NotNull(authorize);
        Assert.Equal(AppPolicies.RequireAdmin, authorize!.Policy);

        var roleAction = typeof(AdminUsersController).GetMethod(nameof(AdminUsersController.UpdateUserRole));
        var statusAction = typeof(AdminUsersController).GetMethod(nameof(AdminUsersController.UpdateUserStatus));

        Assert.NotNull(roleAction?.GetCustomAttribute<ValidateAntiForgeryTokenAttribute>());
        Assert.NotNull(statusAction?.GetCustomAttribute<ValidateAntiForgeryTokenAttribute>());
    }

    [Theory]
    [InlineData("customer", AppRoles.Customer)]
    [InlineData("  STAFF ", AppRoles.Staff)]
    [InlineData("Admin", AppRoles.Admin)]
    [InlineData("SuperAdmin", null)]
    [InlineData("", null)]
    public void AdminUsersController_NormalizeRole_ValidatesAllowedRoles(string input, string? expected)
    {
        Assert.Equal(expected, AdminUsersController.NormalizeRole(input));
    }

    [Fact]
    public void SensitiveEndpoints_EnableRateLimitingPolicies()
    {
        var loginRateLimit = typeof(AuthController)
            .GetMethod(nameof(AuthController.Login))
            ?.GetCustomAttribute<EnableRateLimitingAttribute>();
        var registerRateLimit = typeof(AuthController)
            .GetMethod(nameof(AuthController.Register))
            ?.GetCustomAttribute<EnableRateLimitingAttribute>();
        var uploadRateLimit = typeof(AdminUploadsController)
            .GetMethod(nameof(AdminUploadsController.UploadImage))
            ?.GetCustomAttribute<EnableRateLimitingAttribute>();

        Assert.Equal(RateLimitPolicies.Auth, loginRateLimit?.PolicyName);
        Assert.Equal(RateLimitPolicies.Auth, registerRateLimit?.PolicyName);
        Assert.Equal(RateLimitPolicies.Upload, uploadRateLimit?.PolicyName);
    }

    [Fact]
    public async Task HealthEndpoint_IncludesBaselineSecurityHeaders()
    {
        using var client = _factory.CreateClient();
        var response = await client.GetAsync("/api/health");

        Assert.True(response.IsSuccessStatusCode);
        Assert.Equal("nosniff", response.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal("DENY", response.Headers.GetValues("X-Frame-Options").Single());
        Assert.Equal("strict-origin-when-cross-origin", response.Headers.GetValues("Referrer-Policy").Single());
    }
}
