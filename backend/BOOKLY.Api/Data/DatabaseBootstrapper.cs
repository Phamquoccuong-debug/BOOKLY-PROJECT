using System.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Logging;

namespace BOOKLY.Api.Data;

/// <summary>
/// Bootstraps the relational database schema safely for both:
/// 1) Existing databases (runs incremental EF Core migrations), and
/// 2) Fresh empty SQL Server instances (creates the full current model schema via CreateTablesAsync
///    and stamps __EFMigrationsHistory, avoiding failures from the intentionally empty BaselineCurrentSchema migration).
/// </summary>
public static class DatabaseBootstrapper
{
    private const string EfProductVersion = "10.0.16";

    public static async Task EnsureDatabaseReadyAsync(
        ApplicationDbContext db,
        ILogger logger,
        CancellationToken cancellationToken = default)
    {
        if (!db.Database.IsRelational())
        {
            return;
        }

        var creator = db.Database.GetService<IRelationalDatabaseCreator>();
        if (!await creator.ExistsAsync(cancellationToken))
        {
            logger.LogInformation("Database does not exist yet. Creating BookstoreDB...");
            await creator.CreateAsync(cancellationToken);
        }

        var hasUsersTable = await TableExistsAsync(db, "Users", cancellationToken);
        if (!hasUsersTable)
        {
            logger.LogInformation(
                "Fresh database detected (dbo.Users not found). Creating full EF Core schema and stamping migration history...");

            // Clean up any partial history table left from an interrupted MigrateAsync attempt
            await db.Database.ExecuteSqlRawAsync(
                "IF OBJECT_ID(N'dbo.__EFMigrationsHistory', N'U') IS NOT NULL DROP TABLE dbo.__EFMigrationsHistory;",
                cancellationToken);

            await creator.CreateTablesAsync(cancellationToken);

            await StampAllMigrationsAsync(db, cancellationToken);

            logger.LogInformation("Fresh BookstoreDB schema created and migration history stamped successfully.");
            return;
        }

        await db.Database.MigrateAsync(cancellationToken);
        logger.LogInformation("Incremental EF Core migrations verified/applied successfully.");
    }

    private static async Task<bool> TableExistsAsync(
        ApplicationDbContext db,
        string tableName,
        CancellationToken cancellationToken)
    {
        var connection = db.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            await using var command = connection.CreateCommand();
            command.CommandText = "SELECT CASE WHEN OBJECT_ID(@tableName, N'U') IS NOT NULL THEN 1 ELSE 0 END";
            var param = command.CreateParameter();
            param.ParameterName = "@tableName";
            param.Value = $"dbo.{tableName}";
            command.Parameters.Add(param);

            var scalar = await command.ExecuteScalarAsync(cancellationToken);
            return Convert.ToInt32(scalar) == 1;
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    private static async Task StampAllMigrationsAsync(
        ApplicationDbContext db,
        CancellationToken cancellationToken)
    {
        await db.Database.ExecuteSqlRawAsync(
            """
            IF OBJECT_ID(N'dbo.__EFMigrationsHistory', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.__EFMigrationsHistory (
                    MigrationId nvarchar(150) NOT NULL CONSTRAINT PK___EFMigrationsHistory PRIMARY KEY,
                    ProductVersion nvarchar(32) NOT NULL
                );
            END;
            """,
            cancellationToken);

        foreach (var migrationId in db.Database.GetMigrations())
        {
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"""
                IF NOT EXISTS (SELECT 1 FROM dbo.__EFMigrationsHistory WHERE MigrationId = {migrationId})
                BEGIN
                    INSERT INTO dbo.__EFMigrationsHistory (MigrationId, ProductVersion)
                    VALUES ({migrationId}, {EfProductVersion});
                END;
                """,
                cancellationToken);
        }
    }
}
