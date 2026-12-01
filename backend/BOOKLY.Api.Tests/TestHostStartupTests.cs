using System.Net;

namespace BOOKLY.Api.Tests;

/// <summary>
/// Basic integration test verifying that CustomWebApplicationFactory bootstraps successfully
/// and processes HTTP requests in memory without errors.
/// </summary>
public class TestHostStartupTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public TestHostStartupTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task TestHost_StartsAndResponds404_ForNonExistentRoute()
    {
        // Arrange
        var client = _factory.CreateClient();

        // Act - Request a non-existent route to verify HTTP pipeline without invoking database
        var response = await client.GetAsync("/api/non-existent-route-for-testing-startup-404");

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
