using BOOKLY.Api.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace BOOKLY.Api.Data;

public class ApplicationDbContext : IdentityDbContext<ApplicationUser, ApplicationRole, int>
{
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
        : base(options)
    {
    }

    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Publisher> Publishers => Set<Publisher>();
    public DbSet<Author> Authors => Set<Author>();
    public DbSet<Book> Books => Set<Book>();
    public DbSet<BookAuthor> BookAuthors => Set<BookAuthor>();
    public DbSet<Inventory> Inventory => Set<Inventory>();
    public DbSet<InventoryLog> InventoryLogs => Set<InventoryLog>();
    public DbSet<Cart> Carts => Set<Cart>();
    public DbSet<CartItem> CartItems => Set<CartItem>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();
    public DbSet<Payment> Payments => Set<Payment>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        // ── Identity Tables Mapping (Custom names in BookstoreDB) ───────────
        builder.Entity<ApplicationUser>(entity =>
        {
            entity.ToTable("Users");

            entity.Property(u => u.FullName)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(u => u.Status)
                .IsRequired()
                .HasMaxLength(20)
                .HasDefaultValue("ACTIVE");

            entity.Property(u => u.CreatedAt)
                .IsRequired();

            entity.Property(u => u.UpdatedAt)
                .IsRequired();
        });

        builder.Entity<ApplicationRole>(entity =>
        {
            entity.ToTable("Roles");
        });

        builder.Entity<IdentityUserRole<int>>(entity =>
        {
            entity.ToTable("UserRoles");

            // Enforce maximum 1 role per user (matches BookstoreDB UX_UserRoles_UserId)
            entity.HasIndex(ur => ur.UserId)
                .IsUnique()
                .HasDatabaseName("UX_UserRoles_UserId");
        });

        builder.Entity<IdentityUserClaim<int>>(entity =>
        {
            entity.ToTable("UserClaims");
        });

        builder.Entity<IdentityRoleClaim<int>>(entity =>
        {
            entity.ToTable("RoleClaims");
        });

        builder.Entity<IdentityUserLogin<int>>(entity =>
        {
            entity.ToTable("UserLogins");
        });

        builder.Entity<IdentityUserToken<int>>(entity =>
        {
            entity.ToTable("UserTokens");
        });

        // ── Category Configuration ──────────────────────────────────────────
        builder.Entity<Category>(entity =>
        {
            entity.ToTable("Categories");
            entity.HasKey(c => c.Id);

            entity.Property(c => c.Name)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(c => c.Slug)
                .IsRequired()
                .HasMaxLength(180)
                .IsUnicode(false);

            entity.HasIndex(c => c.Slug)
                .IsUnique()
                .HasDatabaseName("UQ_Categories_Slug");

            entity.Property(c => c.IsActive)
                .HasDefaultValue(true);

            entity.Property(c => c.CreatedAt)
                .IsRequired();
        });

        // ── Publisher Configuration ─────────────────────────────────────────
        builder.Entity<Publisher>(entity =>
        {
            entity.ToTable("Publishers");
            entity.HasKey(p => p.Id);

            entity.Property(p => p.Name)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(p => p.CreatedAt)
                .IsRequired();
        });

        // ── Author Configuration ────────────────────────────────────────────
        builder.Entity<Author>(entity =>
        {
            entity.ToTable("Authors");
            entity.HasKey(a => a.Id);

            entity.Property(a => a.Name)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(a => a.Bio);

            entity.Property(a => a.CreatedAt)
                .IsRequired();
        });

        // ── Book Configuration ──────────────────────────────────────────────
        builder.Entity<Book>(entity =>
        {
            entity.ToTable("Books", t =>
            {
                t.HasCheckConstraint("CK_Books_Price", "[Price] >= 0");
            });

            entity.HasKey(b => b.Id);

            entity.Property(b => b.CategoryId)
                .IsRequired();

            entity.Property(b => b.PublisherId);

            entity.Property(b => b.ISBN)
                .HasMaxLength(20)
                .IsUnicode(false);

            entity.HasIndex(b => b.ISBN)
                .IsUnique()
                .HasFilter("[ISBN] IS NOT NULL")
                .HasDatabaseName("UX_Books_ISBN");

            entity.Property(b => b.Title)
                .IsRequired()
                .HasMaxLength(255);

            entity.HasIndex(b => b.Title)
                .HasDatabaseName("IX_Books_Title");

            entity.Property(b => b.Description);

            entity.Property(b => b.Price)
                .IsRequired();

            entity.Property(b => b.CoverImageUrl)
                .HasMaxLength(1000);

            entity.Property(b => b.PublicationYear);

            entity.Property(b => b.Pages);

            entity.Property(b => b.Status)
                .IsRequired()
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasDefaultValue("ACTIVE");

            entity.Property(b => b.CreatedAt)
                .IsRequired();

            entity.Property(b => b.UpdatedAt)
                .IsRequired();

            entity.HasOne(b => b.Category)
                .WithMany(c => c.Books)
                .HasForeignKey(b => b.CategoryId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasIndex(b => b.CategoryId)
                .HasDatabaseName("IX_Books_CategoryId");

            entity.HasOne(b => b.Publisher)
                .WithMany(p => p.Books)
                .HasForeignKey(b => b.PublisherId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // ── BookAuthor Configuration (Many-to-Many Junction) ────────────────
        builder.Entity<BookAuthor>(entity =>
        {
            entity.ToTable("BookAuthors");

            entity.HasKey(ba => new { ba.BookId, ba.AuthorId })
                .HasName("PK_BookAuthors");

            entity.HasOne(ba => ba.Book)
                .WithMany(b => b.BookAuthors)
                .HasForeignKey(ba => ba.BookId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(ba => ba.Author)
                .WithMany(a => a.BookAuthors)
                .HasForeignKey(ba => ba.AuthorId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasIndex(ba => ba.AuthorId)
                .HasDatabaseName("IX_BookAuthors_AuthorId");
        });

        // ── Inventory Configuration ─────────────────────────────────────────
        builder.Entity<Inventory>(entity =>
        {
            entity.ToTable("Inventory");

            entity.HasKey(i => i.BookId);

            entity.Property(i => i.QuantityOnHand)
                .IsRequired()
                .HasDefaultValue(0);

            entity.Property(i => i.QuantityReserved)
                .IsRequired()
                .HasDefaultValue(0);

            entity.Property(i => i.LowStockThreshold)
                .IsRequired()
                .HasDefaultValue(5);

            entity.Property(i => i.UpdatedAt)
                .IsRequired();

            entity.HasOne(i => i.Book)
                .WithOne(b => b.Inventory)
                .HasForeignKey<Inventory>(i => i.BookId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // ── InventoryLog Configuration ──────────────────────────────────────
        builder.Entity<InventoryLog>(entity =>
        {
            entity.ToTable("InventoryLogs");

            entity.HasKey(il => il.Id);

            entity.Property(il => il.BookId)
                .IsRequired();

            entity.Property(il => il.ChangeQty)
                .IsRequired();

            entity.Property(il => il.Reason)
                .IsRequired()
                .HasMaxLength(30)
                .IsUnicode(false);

            entity.Property(il => il.OrderId);

            entity.Property(il => il.CreatedBy);

            entity.Property(il => il.CreatedAt)
                .IsRequired();

            entity.HasOne(il => il.Book)
                .WithMany(b => b.InventoryLogs)
                .HasForeignKey(il => il.BookId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(il => il.Creator)
                .WithMany()
                .HasForeignKey(il => il.CreatedBy)
                .OnDelete(DeleteBehavior.SetNull);

            entity.HasIndex(il => il.BookId)
                .HasDatabaseName("IX_InventoryLogs_BookId");

            entity.HasIndex(il => il.OrderId)
                .HasDatabaseName("IX_InventoryLogs_OrderId");
        });

        // ── Cart Configuration ──────────────────────────────────────────────
        builder.Entity<Cart>(entity =>
        {
            entity.ToTable("Carts");
            entity.HasKey(c => c.Id);

            entity.Property(c => c.UserId)
                .IsRequired();

            // One user has at most one active cart
            entity.HasIndex(c => c.UserId)
                .IsUnique();

            entity.HasOne(c => c.User)
                .WithOne(u => u.Cart)
                .HasForeignKey<Cart>(c => c.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // ── CartItem Configuration ──────────────────────────────────────────
        builder.Entity<CartItem>(entity =>
        {
            entity.ToTable("CartItems", t =>
            {
                t.HasCheckConstraint("CK_CartItems_Quantity", "[Quantity] > 0");
            });

            entity.HasKey(ci => ci.Id);

            entity.Property(ci => ci.CartId)
                .IsRequired();

            entity.Property(ci => ci.BookId)
                .IsRequired();

            entity.Property(ci => ci.Quantity)
                .IsRequired()
                .HasDefaultValue(1);

            entity.Property(ci => ci.CreatedAt)
                .IsRequired();

            // A Cart must not contain duplicate rows for the same Book (UQ_CartItems_Cart_Book)
            entity.HasIndex(ci => new { ci.CartId, ci.BookId })
                .IsUnique()
                .HasDatabaseName("UQ_CartItems_Cart_Book");

            entity.HasIndex(ci => ci.BookId)
                .HasDatabaseName("IX_CartItems_BookId");

            entity.HasOne(ci => ci.Cart)
                .WithMany(c => c.Items)
                .HasForeignKey(ci => ci.CartId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(ci => ci.Book)
                .WithMany(b => b.CartItems)
                .HasForeignKey(ci => ci.BookId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // ── Order Configuration ─────────────────────────────────────────────
        builder.Entity<Order>(entity =>
        {
            entity.ToTable("Orders");
            entity.HasKey(o => o.Id);

            entity.Property(o => o.OrderNumber)
                .IsRequired()
                .HasMaxLength(50);

            entity.HasIndex(o => o.OrderNumber)
                .IsUnique();

            entity.Property(o => o.RecipientName)
                .IsRequired()
                .HasMaxLength(100);

            entity.Property(o => o.RecipientPhone)
                .IsRequired()
                .HasMaxLength(20);

            entity.Property(o => o.ShippingAddress)
                .IsRequired()
                .HasMaxLength(500);

            entity.Property(o => o.Subtotal)
                .HasPrecision(18, 2);

            entity.Property(o => o.ShippingFee)
                .HasPrecision(18, 2);

            entity.Property(o => o.TotalAmount)
                .HasPrecision(18, 2);

            entity.Property(o => o.OrderStatus)
                .HasConversion<string>()
                .HasMaxLength(30);

            entity.Property(o => o.PaymentStatus)
                .HasConversion<string>()
                .HasMaxLength(30);

            entity.HasOne(o => o.User)
                .WithMany(u => u.Orders)
                .HasForeignKey(o => o.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasIndex(o => o.UserId);
            entity.HasIndex(o => o.CreatedAt);
        });

        // ── OrderItem Configuration ─────────────────────────────────────────
        builder.Entity<OrderItem>(entity =>
        {
            entity.ToTable("OrderItems", t =>
            {
                t.HasCheckConstraint("CK_OrderItems_Quantity", "[Quantity] > 0");
            });

            entity.HasKey(oi => oi.Id);

            entity.Property(oi => oi.OrderId)
                .IsRequired();

            entity.Property(oi => oi.BookId)
                .IsRequired();

            entity.Property(oi => oi.BookTitleSnapshot)
                .IsRequired()
                .HasMaxLength(255);

            entity.Property(oi => oi.UnitPrice)
                .IsRequired();

            entity.Property(oi => oi.Quantity)
                .IsRequired();

            entity.Property(oi => oi.LineTotal)
                .IsRequired();

            entity.HasIndex(oi => oi.OrderId)
                .HasDatabaseName("IX_OrderItems_OrderId");

            entity.HasIndex(oi => oi.BookId)
                .HasDatabaseName("IX_OrderItems_BookId");

            entity.HasOne(oi => oi.Order)
                .WithMany(o => o.OrderItems)
                .HasForeignKey(oi => oi.OrderId)
                .OnDelete(DeleteBehavior.Restrict);

            // Crucial: DeleteBehavior.Restrict preserves historical order data (matches SQL NO_ACTION)
            entity.HasOne(oi => oi.Book)
                .WithMany(b => b.OrderItems)
                .HasForeignKey(oi => oi.BookId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // ── Payment Configuration ───────────────────────────────────────────
        builder.Entity<Payment>(entity =>
        {
            entity.ToTable("Payments");
            entity.HasKey(p => p.Id);

            entity.Property(p => p.Provider)
                .IsRequired()
                .HasMaxLength(50);

            entity.Property(p => p.ProviderTransactionId)
                .HasMaxLength(100);

            entity.Property(p => p.IdempotencyKey)
                .HasMaxLength(100);

            entity.Property(p => p.Amount)
                .HasPrecision(18, 2);

            entity.Property(p => p.PaymentStatus)
                .HasConversion<string>()
                .HasMaxLength(30);

            entity.HasIndex(p => p.ProviderTransactionId)
                .IsUnique()
                .HasFilter("[ProviderTransactionId] IS NOT NULL");

            entity.HasIndex(p => p.IdempotencyKey)
                .IsUnique()
                .HasFilter("[IdempotencyKey] IS NOT NULL");

            entity.HasOne(p => p.Order)
                .WithMany(o => o.Payments)
                .HasForeignKey(p => p.OrderId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
