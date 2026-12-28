using BOOKLY.Api.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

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
    public DbSet<PaymentTransaction> PaymentTransactions => Set<PaymentTransaction>();
    public DbSet<SystemSetting> SystemSettings => Set<SystemSetting>();

    public DbSet<ShippingAddress> ShippingAddresses => Set<ShippingAddress>();
    public DbSet<Favorite> Favorites => Set<Favorite>();
    public DbSet<Promotion> Promotions => Set<Promotion>();
    public DbSet<BookReview> BookReviews => Set<BookReview>();
    public DbSet<BookPreviewPage> BookPreviewPages => Set<BookPreviewPage>();
    public DbSet<HeroBanner> HeroBanners => Set<HeroBanner>();
    public DbSet<EmailOtpCode> EmailOtpCodes => Set<EmailOtpCode>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        base.ConfigureConventions(configurationBuilder);

        configurationBuilder.Properties<DateTime>()
            .HaveConversion<UtcDateTimeConverter>();

        configurationBuilder.Properties<DateTime?>()
            .HaveConversion<NullableUtcDateTimeConverter>();
    }

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        StorefrontModelConfiguration.Configure(builder);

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

            entity.Property(il => il.QuantityOnHandChange)
                .IsRequired()
                .HasDefaultValue(0);

            entity.Property(il => il.QuantityReservedChange)
                .IsRequired()
                .HasDefaultValue(0);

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

        var orderStatusConverter = new ValueConverter<OrderStatus, string>(
            v => OrderStatusToString(v),
            v => ParseOrderStatus(v));

        var paymentStatusConverter = new ValueConverter<PaymentStatus, string>(
            v => PaymentStatusToString(v),
            v => ParsePaymentStatus(v));

        var paymentMethodConverter = new ValueConverter<PaymentMethod, string>(
            v => PaymentMethodToString(v),
            v => ParsePaymentMethod(v));

        // ── Order Configuration ─────────────────────────────────────────────
        builder.Entity<Order>(entity =>
        {
            entity.ToTable("Orders", t =>
            {
                t.HasCheckConstraint(
                    "CK_Orders_Amounts",
                    "[Subtotal] >= 0 AND [ShippingFee] >= 0 AND [DiscountAmount] >= 0 AND [TotalAmount] >= 0");
                t.HasCheckConstraint(
                    "CK_Orders_OrderStatus",
                    "[OrderStatus] IN ('PENDING_PAYMENT', 'CONFIRMED', 'PROCESSING', 'SHIPPING', 'COMPLETED', 'CANCELLED')");
                t.HasCheckConstraint(
                    "CK_Orders_PaymentStatus",
                    "[PaymentStatus] IN ('PENDING', 'PAID', 'FAILED', 'CANCELLED', 'EXPIRED')");
            });

            entity.HasKey(o => o.Id);

            entity.Property(o => o.OrderCode)
                .IsRequired()
                .HasMaxLength(30)
                .IsUnicode(false);

            entity.HasIndex(o => o.OrderCode)
                .IsUnique()
                .HasDatabaseName("UQ_Orders_OrderCode");

            entity.Property(o => o.UserId)
                .IsRequired();

            entity.Property(o => o.PromotionId);

            entity.Property(o => o.ReceiverName)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(o => o.ReceiverPhone)
                .IsRequired()
                .HasMaxLength(20);

            entity.Property(o => o.Province)
                .IsRequired()
                .HasMaxLength(100);

            entity.Property(o => o.District)
                .IsRequired()
                .HasMaxLength(100);

            entity.Property(o => o.Ward)
                .IsRequired()
                .HasMaxLength(100);

            entity.Property(o => o.AddressLine)
                .IsRequired()
                .HasMaxLength(255);

            entity.Property(o => o.Subtotal)
                .IsRequired();

            entity.Property(o => o.ShippingFee)
                .IsRequired()
                .HasDefaultValue(0L);

            entity.Property(o => o.DiscountAmount)
                .IsRequired()
                .HasDefaultValue(0L);

            entity.Property(o => o.TotalAmount)
                .IsRequired();

            entity.Property(o => o.OrderStatus)
                .IsRequired()
                .HasConversion(orderStatusConverter)
                .HasMaxLength(30)
                .IsUnicode(false)
                .HasDefaultValue(OrderStatus.PendingPayment);

            entity.Property(o => o.PaymentStatus)
                .IsRequired()
                .HasConversion(paymentStatusConverter)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasDefaultValue(PaymentStatus.Pending);

            entity.Property(o => o.ExpiresAt);

            entity.Property(o => o.PaidAt);

            entity.Property(o => o.CreatedAt)
                .IsRequired();

            entity.Property(o => o.UpdatedAt)
                .IsRequired();

            entity.HasOne(o => o.User)
                .WithMany(u => u.Orders)
                .HasForeignKey(o => o.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasIndex(o => new { o.UserId, o.CreatedAt })
                .HasDatabaseName("IX_Orders_UserId_CreatedAt");

            entity.HasIndex(o => o.OrderStatus)
                .HasDatabaseName("IX_Orders_OrderStatus");

            entity.HasIndex(o => o.PaymentStatus)
                .HasDatabaseName("IX_Orders_PaymentStatus");

            entity.HasIndex(o => o.ExpiresAt)
                .HasDatabaseName("IX_Orders_ExpiresAt");
        });

        // ── OrderItem Configuration ─────────────────────────────────────────
        builder.Entity<OrderItem>(entity =>
        {
            entity.ToTable("OrderItems", t =>
            {
                t.HasCheckConstraint(
                    "CK_OrderItems_Values",
                    "[UnitPrice] >= 0 AND [Quantity] > 0 AND [LineTotal] >= 0");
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
            entity.ToTable("Payments", t =>
            {
                t.HasCheckConstraint("CK_Payments_Amount", "[Amount] >= 0");
                t.HasCheckConstraint("CK_Payments_Method", "[Method] IN ('VNPAY', 'COD')");
                t.HasCheckConstraint(
                    "CK_Payments_Status",
                    "[Status] IN ('PENDING', 'PAID', 'FAILED', 'CANCELLED', 'EXPIRED')");
            });

            entity.HasKey(p => p.Id);

            entity.Property(p => p.OrderId)
                .IsRequired();

            entity.HasIndex(p => p.OrderId)
                .IsUnique()
                .HasDatabaseName("UQ_Payments_OrderId");

            entity.Property(p => p.Method)
                .IsRequired()
                .HasConversion(paymentMethodConverter)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasDefaultValue(PaymentMethod.Vnpay);

            entity.Property(p => p.Amount)
                .IsRequired();

            entity.Property(p => p.Status)
                .IsRequired()
                .HasConversion(paymentStatusConverter)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasDefaultValue(PaymentStatus.Pending);

            entity.Property(p => p.RequiresReview)
                .IsRequired()
                .HasDefaultValue(false);

            entity.Property(p => p.PaidAt);

            entity.Property(p => p.CreatedAt)
                .IsRequired();

            entity.Property(p => p.UpdatedAt)
                .IsRequired();

            entity.HasOne(p => p.Order)
                .WithOne(o => o.Payment)
                .HasForeignKey<Payment>(p => p.OrderId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // ── PaymentTransaction Configuration ────────────────────────────────
        builder.Entity<PaymentTransaction>(entity =>
        {
            entity.ToTable("PaymentTransactions", t =>
            {
                t.HasCheckConstraint("CK_PaymentTransactions_Amount", "[Amount] >= 0");
                t.HasCheckConstraint(
                    "CK_PaymentTransactions_RawResponse",
                    "[RawResponse] IS NULL OR ISJSON([RawResponse]) = 1");
                t.HasCheckConstraint(
                    "CK_PaymentTransactions_Status",
                    "[Status] IN ('PENDING', 'PAID', 'FAILED', 'CANCELLED', 'EXPIRED')");
            });

            entity.HasKey(pt => pt.Id);

            entity.Property(pt => pt.PaymentId)
                .IsRequired();

            entity.Property(pt => pt.TxnRef)
                .IsRequired()
                .HasMaxLength(100)
                .IsUnicode(false);

            entity.HasIndex(pt => pt.TxnRef)
                .IsUnique()
                .HasDatabaseName("UQ_PaymentTransactions_TxnRef");

            entity.Property(pt => pt.Gateway)
                .IsRequired()
                .HasMaxLength(30)
                .IsUnicode(false)
                .HasDefaultValue("VNPAY");

            entity.Property(pt => pt.Amount)
                .IsRequired();

            entity.Property(pt => pt.Status)
                .IsRequired()
                .HasConversion(paymentStatusConverter)
                .HasMaxLength(20)
                .IsUnicode(false)
                .HasDefaultValue(PaymentStatus.Pending);

            entity.Property(pt => pt.GatewayTxnNo)
                .HasMaxLength(100)
                .IsUnicode(false);

            entity.HasIndex(pt => pt.GatewayTxnNo)
                .HasFilter("[GatewayTxnNo] IS NOT NULL")
                .HasDatabaseName("IX_PaymentTransactions_GatewayTxnNo");

            entity.Property(pt => pt.BankCode)
                .HasMaxLength(50)
                .IsUnicode(false);

            entity.Property(pt => pt.ResponseCode)
                .HasMaxLength(20)
                .IsUnicode(false);

            entity.Property(pt => pt.IsSignatureValid);

            entity.Property(pt => pt.RawResponse);

            entity.Property(pt => pt.ExpiredAt);

            entity.Property(pt => pt.CompletedAt);

            entity.Property(pt => pt.CreatedAt)
                .IsRequired()
                .HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasIndex(pt => pt.PaymentId)
                .HasDatabaseName("IX_PaymentTransactions_PaymentId");

            entity.HasOne(pt => pt.Payment)
                .WithMany(p => p.Transactions)
                .HasForeignKey(pt => pt.PaymentId)
                .HasConstraintName("FK_PaymentTransactions_Payments")
                .OnDelete(DeleteBehavior.Restrict);
        });

        // ── SystemSetting Configuration ─────────────────────────────────────
        builder.Entity<SystemSetting>(entity =>
        {
            entity.ToTable("SystemSettings");

            entity.HasKey(s => s.Key);

            entity.Property(s => s.Key)
                .IsRequired()
                .HasMaxLength(100)
                .IsUnicode(false);

            entity.Property(s => s.Value)
                .IsRequired()
                .HasMaxLength(500);

            entity.Property(s => s.Description)
                .HasMaxLength(255);

            entity.Property(s => s.UpdatedBy);

            entity.Property(s => s.UpdatedAt)
                .IsRequired()
                .HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(s => s.Updater)
                .WithMany()
                .HasForeignKey(s => s.UpdatedBy)
                .OnDelete(DeleteBehavior.SetNull);
        });

        // ── BookPreviewPage Configuration ───────────────────────────────────
        builder.Entity<BookPreviewPage>(entity =>
        {
            entity.ToTable("BookPreviewPages", t =>
            {
                t.HasCheckConstraint("CK_BookPreviewPages_PageNumber", "[PageNumber] BETWEEN 1 AND 5");
            });

            entity.HasKey(p => p.Id);

            entity.Property(p => p.BookId)
                .IsRequired();

            entity.Property(p => p.PageNumber)
                .IsRequired();

            entity.Property(p => p.Title)
                .HasMaxLength(150);

            entity.Property(p => p.Content);

            entity.Property(p => p.ImageUrl)
                .HasMaxLength(1000);

            entity.Property(p => p.CreatedAt)
                .IsRequired()
                .HasDefaultValueSql("SYSUTCDATETIME()");

            entity.Property(p => p.UpdatedAt)
                .IsRequired()
                .HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasIndex(p => new { p.BookId, p.PageNumber })
                .IsUnique()
                .HasDatabaseName("UQ_BookPreviewPages_BookId_PageNumber");

            entity.HasOne(p => p.Book)
                .WithMany(b => b.PreviewPages)
                .HasForeignKey(p => p.BookId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // ── HeroBanner Configuration ────────────────────────────────────────
        builder.Entity<HeroBanner>(entity =>
        {
            entity.ToTable("HeroBanners");

            entity.HasKey(b => b.Id);

            entity.Property(b => b.Eyebrow)
                .HasMaxLength(120);

            entity.Property(b => b.Title)
                .IsRequired()
                .HasMaxLength(200);

            entity.Property(b => b.Subtitle)
                .HasMaxLength(400);

            entity.Property(b => b.ImageUrl)
                .IsRequired()
                .HasMaxLength(1000);

            entity.Property(b => b.CtaLabel)
                .HasMaxLength(80);

            entity.Property(b => b.CtaLink)
                .HasMaxLength(300);

            entity.Property(b => b.DisplayOrder)
                .IsRequired()
                .HasDefaultValue(0);

            entity.Property(b => b.IsActive)
                .IsRequired()
                .HasDefaultValue(true);

            entity.Property(b => b.CreatedAt)
                .IsRequired()
                .HasDefaultValueSql("SYSUTCDATETIME()");

            entity.Property(b => b.UpdatedAt)
                .IsRequired()
                .HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasIndex(b => new { b.IsActive, b.DisplayOrder })
                .HasDatabaseName("IX_HeroBanners_IsActive_DisplayOrder");
        });

        // ── EmailOtpCode Configuration ──────────────────────────────────────
        builder.Entity<EmailOtpCode>(entity =>
        {
            entity.ToTable("EmailOtpCodes");

            entity.HasKey(o => o.Id);

            entity.Property(o => o.Email)
                .IsRequired()
                .HasMaxLength(256);

            entity.Property(o => o.Purpose)
                .IsRequired()
                .HasMaxLength(30)
                .IsUnicode(false);

            entity.Property(o => o.CodeHash)
                .IsRequired()
                .HasMaxLength(64)
                .IsUnicode(false);

            entity.Property(o => o.ExpiresAt)
                .IsRequired();

            entity.Property(o => o.AttemptCount)
                .IsRequired()
                .HasDefaultValue(0);

            entity.Property(o => o.ConsumedAt);

            entity.Property(o => o.CreatedAt)
                .IsRequired()
                .HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasIndex(o => new { o.Email, o.Purpose, o.CreatedAt })
                .HasDatabaseName("IX_EmailOtpCodes_Email_Purpose_CreatedAt");
        });
    }

    private static string OrderStatusToString(OrderStatus status) => status switch
    {
        OrderStatus.PendingPayment => "PENDING_PAYMENT",
        OrderStatus.Confirmed => "CONFIRMED",
        OrderStatus.Processing => "PROCESSING",
        OrderStatus.Shipping => "SHIPPING",
        OrderStatus.Completed => "COMPLETED",
        OrderStatus.Cancelled => "CANCELLED",
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, null)
    };

    private static OrderStatus ParseOrderStatus(string value) => value switch
    {
        "PENDING_PAYMENT" => OrderStatus.PendingPayment,
        "CONFIRMED" => OrderStatus.Confirmed,
        "PROCESSING" => OrderStatus.Processing,
        "SHIPPING" => OrderStatus.Shipping,
        "COMPLETED" => OrderStatus.Completed,
        "CANCELLED" => OrderStatus.Cancelled,
        _ => throw new InvalidOperationException($"Unknown OrderStatus value '{value}'.")
    };

    private static string PaymentStatusToString(PaymentStatus status) => status switch
    {
        PaymentStatus.Pending => "PENDING",
        PaymentStatus.Paid => "PAID",
        PaymentStatus.Failed => "FAILED",
        PaymentStatus.Cancelled => "CANCELLED",
        PaymentStatus.Expired => "EXPIRED",
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, null)
    };

    private static PaymentStatus ParsePaymentStatus(string value) => value switch
    {
        "PENDING" => PaymentStatus.Pending,
        "PAID" => PaymentStatus.Paid,
        "FAILED" => PaymentStatus.Failed,
        "CANCELLED" => PaymentStatus.Cancelled,
        "EXPIRED" => PaymentStatus.Expired,
        _ => throw new InvalidOperationException($"Unknown PaymentStatus value '{value}'.")
    };

    private static string PaymentMethodToString(PaymentMethod method) => method switch
    {
        PaymentMethod.Vnpay => "VNPAY",
        PaymentMethod.Cod => "COD",
        _ => throw new ArgumentOutOfRangeException(nameof(method), method, null)
    };

    private static PaymentMethod ParsePaymentMethod(string value) => value switch
    {
        "VNPAY" => PaymentMethod.Vnpay,
        "COD" => PaymentMethod.Cod,
        _ => throw new InvalidOperationException($"Unknown PaymentMethod value '{value}'.")
    };

    private sealed class UtcDateTimeConverter : ValueConverter<DateTime, DateTime>
    {
        public UtcDateTimeConverter()
            : base(
                v => v.Kind == DateTimeKind.Utc ? v : v.Kind == DateTimeKind.Local ? v.ToUniversalTime() : DateTime.SpecifyKind(v, DateTimeKind.Utc),
                v => DateTime.SpecifyKind(v, DateTimeKind.Utc))
        {
        }
    }

    private sealed class NullableUtcDateTimeConverter : ValueConverter<DateTime?, DateTime?>
    {
        public NullableUtcDateTimeConverter()
            : base(
                v => v.HasValue
                    ? (v.Value.Kind == DateTimeKind.Utc ? v.Value : v.Value.Kind == DateTimeKind.Local ? v.Value.ToUniversalTime() : DateTime.SpecifyKind(v.Value, DateTimeKind.Utc))
                    : v,
                v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : v)
        {
        }
    }
}
