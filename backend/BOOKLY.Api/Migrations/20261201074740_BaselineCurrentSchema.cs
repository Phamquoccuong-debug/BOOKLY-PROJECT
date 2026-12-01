using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BOOKLY.Api.Migrations
{
    /// <inheritdoc />
    public partial class BaselineCurrentSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Baseline migration: BookstoreDB already contains all existing tables, constraints, and indexes.
            // Intentionally empty so EF Core records the baseline without running DDL/DML.
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Intentionally empty for baseline migration.
        }
    }
}
