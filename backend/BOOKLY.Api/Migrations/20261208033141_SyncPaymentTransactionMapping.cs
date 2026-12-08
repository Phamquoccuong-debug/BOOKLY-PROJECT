using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BOOKLY.Api.Migrations
{
    /// <inheritdoc />
    public partial class SyncPaymentTransactionMapping : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Model snapshot synchronization migration:
            // dbo.PaymentTransactions, its constraints, foreign keys, and indexes already exist
            // with matching schema in BookstoreDB. Intentionally empty to avoid running DDL.
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Intentionally empty: do not drop existing dbo.PaymentTransactions table.
        }
    }
}
