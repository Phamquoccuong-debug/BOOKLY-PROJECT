using BOOKLY.Api.Constants;
using BOOKLY.Api.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace BOOKLY.Api.Data;

/// <summary>
/// Idempotent startup database seeder ensuring core Identity roles, default shipping fee setting,
/// and (in Development only, when no Admin exists yet) a fallback demo Admin account exist.
/// Never overwrites existing records or fails startup when seeding is disabled.
/// </summary>
public static class DbSeeder
{
    public const string DefaultShippingFeeKey = "SHIPPING_FEE";
    public const string DefaultShippingFeeValue = "30000";

    private static readonly string[] CoreRoles =
    [
        AppRoles.Customer,
        AppRoles.Staff,
        AppRoles.Admin
    ];

    public static async Task SeedAsync(
        IServiceProvider services,
        IConfiguration configuration,
        IHostEnvironment environment,
        CancellationToken cancellationToken = default)
    {
        var enabled = configuration.GetValue<bool?>("Seeding:Enabled") ?? true;
        if (!enabled)
        {
            return;
        }

        await using var scope = services.CreateAsyncScope();
        var logger = scope.ServiceProvider
            .GetRequiredService<ILoggerFactory>()
            .CreateLogger("DbSeeder");

        try
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            if (!await db.Database.CanConnectAsync(cancellationToken))
            {
                logger.LogWarning("DbSeeder skipped because the database is currently unreachable.");
                return;
            }

            var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<ApplicationRole>>();
            await EnsureCoreRolesAsync(roleManager, logger);

            await EnsureDefaultShippingFeeAsync(db, logger, cancellationToken);

            var seedDemoAdmin = configuration.GetValue<bool?>("Seeding:SeedDemoAdmin")
                ?? environment.IsDevelopment();

            if (environment.IsDevelopment() && seedDemoAdmin)
            {
                var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
                await EnsureDemoAdminAsync(userManager, configuration, logger);
            }
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "DbSeeder encountered an error during startup seeding.");
        }
    }

    private static async Task EnsureCoreRolesAsync(
        RoleManager<ApplicationRole> roleManager,
        ILogger logger)
    {
        foreach (var roleName in CoreRoles)
        {
            if (await roleManager.RoleExistsAsync(roleName))
            {
                continue;
            }

            var createResult = await roleManager.CreateAsync(new ApplicationRole { Name = roleName });
            if (createResult.Succeeded)
            {
                logger.LogInformation("DbSeeder created missing Identity role '{Role}'.", roleName);
            }
            else
            {
                var errors = string.Join("; ", createResult.Errors.Select(e => e.Description));
                logger.LogWarning("DbSeeder failed to create role '{Role}': {Errors}", roleName, errors);
            }
        }
    }

    private static async Task EnsureDefaultShippingFeeAsync(
        ApplicationDbContext db,
        ILogger logger,
        CancellationToken cancellationToken)
    {
        var exists = await db.SystemSettings
            .AsNoTracking()
            .AnyAsync(s => s.Key == DefaultShippingFeeKey, cancellationToken);

        if (exists)
        {
            return;
        }

        db.SystemSettings.Add(new SystemSetting
        {
            Key = DefaultShippingFeeKey,
            Value = DefaultShippingFeeValue,
            Description = "Phí vận chuyển mặc định (VND)",
            UpdatedBy = null,
            UpdatedAt = DateTime.UtcNow
        });

        await db.SaveChangesAsync(cancellationToken);
        logger.LogInformation("DbSeeder initialized default setting {Key}={Value}.", DefaultShippingFeeKey, DefaultShippingFeeValue);
    }

    private static async Task EnsureDemoAdminAsync(
        UserManager<ApplicationUser> userManager,
        IConfiguration configuration,
        ILogger logger)
    {
        var existingAdmins = await userManager.GetUsersInRoleAsync(AppRoles.Admin);
        if (existingAdmins.Count > 0)
        {
            return;
        }

        var email = (configuration["Seeding:DemoAdminEmail"] ?? "admin@bookly.local").Trim().ToLowerInvariant();
        var password = configuration["Seeding:DemoAdminPassword"] ?? "Admin123!";
        var fullName = (configuration["Seeding:DemoAdminFullName"] ?? "Quản trị viên BOOKLY").Trim();

        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            return;
        }

        var existingUser = await userManager.FindByEmailAsync(email);
        if (existingUser != null)
        {
            return;
        }

        var now = DateTime.UtcNow;
        var adminUser = new ApplicationUser
        {
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FullName = fullName,
            Status = "ACTIVE",
            CreatedAt = now,
            UpdatedAt = now
        };

        var createResult = await userManager.CreateAsync(adminUser, password);
        if (!createResult.Succeeded)
        {
            var errors = string.Join("; ", createResult.Errors.Select(e => e.Description));
            logger.LogWarning("DbSeeder failed to create demo Admin '{Email}': {Errors}", email, errors);
            return;
        }

        var roleResult = await userManager.AddToRoleAsync(adminUser, AppRoles.Admin);
        if (roleResult.Succeeded)
        {
            logger.LogInformation("DbSeeder created initial Development Admin account '{Email}'.", email);
        }
        else
        {
            var errors = string.Join("; ", roleResult.Errors.Select(e => e.Description));
            logger.LogWarning("DbSeeder failed to assign Admin role to '{Email}': {Errors}", email, errors);
        }
    }
}
