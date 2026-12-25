using BOOKLY.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace BOOKLY.Api.Data;

/// <summary>Storefront extensions. ShippingAddresses and Promotions are already created
/// by the original SQLQuery3.sql schema; do not recreate/drop those tables in EF migrations.</summary>
public static class StorefrontModelConfiguration
{
    public static void Configure(ModelBuilder builder)
    {
        builder.Entity<ShippingAddress>(entity =>
        {
            entity.ToTable("ShippingAddresses", t => t.ExcludeFromMigrations());
            entity.HasKey(x => x.Id);
            entity.HasIndex(x => x.UserId).HasDatabaseName("IX_ShippingAddresses_UserId");
            entity.Property(x => x.ReceiverName).HasMaxLength(150).IsRequired();
            entity.Property(x => x.Phone).HasMaxLength(20).IsRequired();
            entity.Property(x => x.Province).HasMaxLength(100).IsRequired();
            entity.Property(x => x.District).HasMaxLength(100).IsRequired();
            entity.Property(x => x.Ward).HasMaxLength(100).IsRequired();
            entity.Property(x => x.AddressLine).HasMaxLength(255).IsRequired();
            entity.Property(x => x.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId)
                .HasConstraintName("FK_ShippingAddresses_Users").OnDelete(DeleteBehavior.Cascade);
        });
        builder.Entity<Promotion>(entity =>
        {
            entity.ToTable("Promotions", t => t.ExcludeFromMigrations());
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Code).IsUnicode(false).HasMaxLength(50).IsRequired();
            entity.Property(x => x.DiscountType).IsUnicode(false).HasMaxLength(10).IsRequired();
            entity.HasIndex(x => x.Code).IsUnique().HasDatabaseName("UQ_Promotions_Code");
            entity.Property(x => x.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
        });
        builder.Entity<Favorite>(entity =>
        {
            entity.ToTable("Favorites");
            entity.HasKey(x => new { x.UserId, x.BookId });
            entity.Property(x => x.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne<Book>().WithMany().HasForeignKey(x => x.BookId)
                .OnDelete(DeleteBehavior.Restrict);
        });
        builder.Entity<BookReview>(entity =>
        {
            entity.ToTable("BookReviews", t => t.HasCheckConstraint("CK_BookReviews_Rating", "[Rating] BETWEEN 1 AND 5"));
            entity.HasKey(x => new { x.UserId, x.BookId });
            entity.Property(x => x.Comment).HasMaxLength(1000).IsRequired();
            entity.Property(x => x.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.Property(x => x.UpdatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
            entity.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne<Book>().WithMany().HasForeignKey(x => x.BookId)
                .OnDelete(DeleteBehavior.Restrict);
        });
    }
}
