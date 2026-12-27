using BOOKLY.Api.Data;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace BOOKLY.Api.Tests;

public class DbSeederTests
{
    [Fact]
    public async Task SeedAsync_WhenDisabledInConfiguration_ReturnsImmediatelyWithoutResolvingDbContext()
    {
        var services = new ServiceCollection()
            .AddLogging()
            .BuildServiceProvider();

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Seeding:Enabled"] = "false"
            })
            .Build();

        var env = new FakeHostEnvironment { EnvironmentName = Environments.Development };

        // Should short-circuit cleanly even though ApplicationDbContext is not registered.
        await DbSeeder.SeedAsync(services, config, env);
    }

    [Fact]
    public void EnsureExcludedStorefrontTablesSql_IdempotentlyCreatesShippingAddressesAndPromotions()
    {
        var sql = DbSeeder.EnsureExcludedStorefrontTablesSql;
        Assert.Contains("IF OBJECT_ID(N'dbo.ShippingAddresses', N'U') IS NULL", sql);
        Assert.Contains("CREATE TABLE dbo.ShippingAddresses", sql);
        Assert.Contains("FK_ShippingAddresses_Users", sql);
        Assert.Contains("IF OBJECT_ID(N'dbo.Promotions', N'U') IS NULL", sql);
        Assert.Contains("CREATE TABLE dbo.Promotions", sql);
        Assert.Contains("UQ_Promotions_Code", sql);
    }

    private sealed class FakeHostEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = Environments.Production;
        public string ApplicationName { get; set; } = "BOOKLY.Api.Tests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}
