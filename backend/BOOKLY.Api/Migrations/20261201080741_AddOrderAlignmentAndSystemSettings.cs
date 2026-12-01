using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BOOKLY.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddOrderAlignmentAndSystemSettings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_Payments_Method",
                table: "Payments");

            migrationBuilder.AddColumn<int>(
                name: "QuantityOnHandChange",
                table: "InventoryLogs",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "QuantityReservedChange",
                table: "InventoryLogs",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateTable(
                name: "SystemSettings",
                columns: table => new
                {
                    Key = table.Column<string>(type: "varchar(100)", unicode: false, maxLength: 100, nullable: false),
                    Value = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    Description = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: true),
                    UpdatedBy = table.Column<int>(type: "int", nullable: true),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "SYSUTCDATETIME()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SystemSettings", x => x.Key);
                    table.ForeignKey(
                        name: "FK_SystemSettings_Users_UpdatedBy",
                        column: x => x.UpdatedBy,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.AddCheckConstraint(
                name: "CK_Payments_Method",
                table: "Payments",
                sql: "[Method] IN ('VNPAY', 'COD')");

            migrationBuilder.CreateIndex(
                name: "IX_SystemSettings_UpdatedBy",
                table: "SystemSettings",
                column: "UpdatedBy");

            migrationBuilder.Sql(@"
UPDATE dbo.InventoryLogs
SET QuantityOnHandChange = ChangeQty,
    QuantityReservedChange = 0
WHERE Reason IN ('IMPORT', 'ADJUST');");

            migrationBuilder.Sql(@"
IF NOT EXISTS (SELECT 1 FROM dbo.SystemSettings WHERE [Key] = 'SHIPPING_FEE')
BEGIN
    INSERT INTO dbo.SystemSettings ([Key], [Value], [Description], [UpdatedBy])
    VALUES ('SHIPPING_FEE', N'30000', N'Phí vận chuyển mặc định (VND)', NULL);
END;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
IF OBJECT_ID(N'dbo.SystemSettings', N'U') IS NOT NULL
BEGIN
    DELETE FROM dbo.SystemSettings WHERE [Key] = 'SHIPPING_FEE';
END;");

            migrationBuilder.DropTable(
                name: "SystemSettings");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Payments_Method",
                table: "Payments");

            migrationBuilder.DropColumn(
                name: "QuantityOnHandChange",
                table: "InventoryLogs");

            migrationBuilder.DropColumn(
                name: "QuantityReservedChange",
                table: "InventoryLogs");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Payments_Method",
                table: "Payments",
                sql: "[Method] = 'VNPAY'");
        }
    }
}
