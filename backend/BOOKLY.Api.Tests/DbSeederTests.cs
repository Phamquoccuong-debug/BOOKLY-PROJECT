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

    private sealed class FakeHostEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = Environments.Production;
        public string ApplicationName { get; set; } = "BOOKLY.Api.Tests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}
