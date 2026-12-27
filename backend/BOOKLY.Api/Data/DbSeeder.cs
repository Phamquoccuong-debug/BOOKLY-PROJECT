using BOOKLY.Api.Constants;
using BOOKLY.Api.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace BOOKLY.Api.Data;

/// <summary>
/// Idempotent startup database seeder ensuring core Identity roles, legacy storefront tables,
/// default shipping fee setting, optional sample catalog data, and (in Development only, when
/// no Admin exists yet) a fallback demo Admin account exist.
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

            await EnsureExcludedStorefrontTablesAsync(db, logger, cancellationToken);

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

            var seedSampleCatalog = configuration.GetValue<bool?>("Seeding:SeedSampleCatalog") ?? false;
            if (seedSampleCatalog)
            {
                await EnsureSampleCatalogAsync(db, logger, cancellationToken);
            }
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "DbSeeder encountered an error during startup seeding.");
        }
    }

    /// <summary>
    /// Ensures ShippingAddresses and Promotions tables exist on fresh SQL Server instances
    /// (these two tables are excluded from EF migrations to stay compatible with legacy SQL schemas).
    /// </summary>
    public const string EnsureExcludedStorefrontTablesSql = """
            IF OBJECT_ID(N'dbo.ShippingAddresses', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.ShippingAddresses (
                    Id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_ShippingAddresses PRIMARY KEY,
                    UserId INT NOT NULL,
                    ReceiverName NVARCHAR(150) NOT NULL,
                    Phone NVARCHAR(20) NOT NULL,
                    Province NVARCHAR(100) NOT NULL,
                    District NVARCHAR(100) NOT NULL,
                    Ward NVARCHAR(100) NOT NULL,
                    AddressLine NVARCHAR(255) NOT NULL,
                    IsDefault BIT NOT NULL CONSTRAINT DF_ShippingAddresses_IsDefault DEFAULT (0),
                    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_ShippingAddresses_CreatedAt DEFAULT (SYSUTCDATETIME()),
                    CONSTRAINT FK_ShippingAddresses_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(Id) ON DELETE CASCADE
                );
                CREATE INDEX IX_ShippingAddresses_UserId ON dbo.ShippingAddresses(UserId);
            END;

            IF OBJECT_ID(N'dbo.Promotions', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.Promotions (
                    Id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Promotions PRIMARY KEY,
                    Code VARCHAR(50) NOT NULL,
                    DiscountType VARCHAR(10) NOT NULL,
                    DiscountValue BIGINT NOT NULL,
                    MinOrderAmount BIGINT NOT NULL CONSTRAINT DF_Promotions_MinOrderAmount DEFAULT (0),
                    StartAt DATETIME2 NOT NULL,
                    EndAt DATETIME2 NOT NULL,
                    UsageLimit INT NULL,
                    UsedCount INT NOT NULL CONSTRAINT DF_Promotions_UsedCount DEFAULT (0),
                    IsActive BIT NOT NULL CONSTRAINT DF_Promotions_IsActive DEFAULT (1),
                    CreatedAt DATETIME2 NOT NULL CONSTRAINT DF_Promotions_CreatedAt DEFAULT (SYSUTCDATETIME()),
                    CONSTRAINT UQ_Promotions_Code UNIQUE (Code)
                );
            END;
            """;

    private static async Task EnsureExcludedStorefrontTablesAsync(
        ApplicationDbContext db,
        ILogger logger,
        CancellationToken cancellationToken)
    {
        if (!db.Database.IsSqlServer())
        {
            return;
        }

        await db.Database.ExecuteSqlRawAsync(EnsureExcludedStorefrontTablesSql, cancellationToken);
        logger.LogInformation("DbSeeder verified ShippingAddresses and Promotions tables.");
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
        var fullName = (configuration["Seeding:DemoAdminFullName"] ?? "Quản trị viên BooKory").Trim();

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

    /// <summary>
    /// Seeds realistic Vietnamese storefront categories, books, inventory, sample preview pages,
    /// and starter promotions ONLY when the corresponding tables are empty.
    /// </summary>
    public static async Task EnsureSampleCatalogAsync(
        ApplicationDbContext db,
        ILogger logger,
        CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        // 1. Seed Categories if empty
        if (!await db.Categories.AnyAsync(cancellationToken))
        {
            var defaultCategories = new[]
            {
                new Category { Name = "Văn học", Slug = "van-hoc", IsActive = true, CreatedAt = now },
                new Category { Name = "Kinh tế", Slug = "kinh-te", IsActive = true, CreatedAt = now },
                new Category { Name = "Thiếu nhi", Slug = "thieu-nhi", IsActive = true, CreatedAt = now },
                new Category { Name = "Kỹ năng sống", Slug = "ky-nang-song", IsActive = true, CreatedAt = now },
                new Category { Name = "Ngoại ngữ", Slug = "ngoai-ngu", IsActive = true, CreatedAt = now },
                new Category { Name = "Giáo khoa", Slug = "giao-khoa", IsActive = true, CreatedAt = now },
                new Category { Name = "Truyện tranh", Slug = "truyen-tranh", IsActive = true, CreatedAt = now },
                new Category { Name = "Sách ngoại văn", Slug = "sach-ngoai-van", IsActive = true, CreatedAt = now }
            };
            db.Categories.AddRange(defaultCategories);
            await db.SaveChangesAsync(cancellationToken);
            logger.LogInformation("DbSeeder seeded {Count} default categories.", defaultCategories.Length);
        }

        // 2. Seed Books, Authors, Publishers, Inventory, and Preview Pages ONLY if Books table is empty
        if (!await db.Books.AnyAsync(cancellationToken))
        {
            var categoryBySlug = await db.Categories
                .ToDictionaryAsync(c => c.Slug, c => c.Id, StringComparer.OrdinalIgnoreCase, cancellationToken);

            var publisherNames = new[]
            {
                "NXB Trẻ",
                "NXB Kim Đồng",
                "NXB Hội Nhà Văn",
                "NXB Tổng Hợp TP.HCM",
                "NXB Thế Giới",
                "NXB Lao Động"
            };
            var existingPublishers = await db.Publishers
                .ToDictionaryAsync(p => p.Name, p => p, StringComparer.OrdinalIgnoreCase, cancellationToken);
            foreach (var name in publisherNames)
            {
                if (!existingPublishers.ContainsKey(name))
                {
                    var pub = new Publisher { Name = name, CreatedAt = now };
                    db.Publishers.Add(pub);
                    existingPublishers[name] = pub;
                }
            }
            await db.SaveChangesAsync(cancellationToken);

            var authorNames = new[]
            {
                "Nguyễn Nhật Ánh",
                "Paulo Coelho",
                "Dale Carnegie",
                "James Clear",
                "Morgan Housel",
                "Antoine de Saint-Exupéry",
                "Yuval Noah Harari",
                "Haruki Murakami",
                "Tô Hoài",
                "Cal Newport",
                "Raymond Murphy",
                "Fujiko F. Fujio"
            };
            var existingAuthors = await db.Authors
                .ToDictionaryAsync(a => a.Name, a => a, StringComparer.OrdinalIgnoreCase, cancellationToken);
            foreach (var name in authorNames)
            {
                if (!existingAuthors.ContainsKey(name))
                {
                    var author = new Author { Name = name, CreatedAt = now };
                    db.Authors.Add(author);
                    existingAuthors[name] = author;
                }
            }
            await db.SaveChangesAsync(cancellationToken);

            var fallbackCategoryId = categoryBySlug.Values.First();
            int ResolveCat(string slug) => categoryBySlug.TryGetValue(slug, out var id) ? id : fallbackCategoryId;

            var sampleSpecs = new[]
            {
                new SampleBookSpec(
                    Title: "Mắt Biếc",
                    ISBN: "9786041140783",
                    CategorySlug: "van-hoc",
                    Publisher: "NXB Trẻ",
                    Author: "Nguyễn Nhật Ánh",
                    Price: 110_000,
                    Year: 2023,
                    Pages: 300,
                    Stock: 35,
                    Cover: "/figma/e4fa1e9677a909b8.png",
                    Description: "Câu chuyện tình yêu trong trẻo nhưng đầy day dứt của Ngạn dành cho Hà Lan — cô bạn có đôi mắt biếc từ thuở ấu thơ ở làng Đo Đo.",
                    Previews:
                    [
                        ("Chương 1 — Làng Đo Đo", "Ngày xưa, ở làng Đo Đo có một khu rừng sim tím ngát mỗi độ hè về. Ngạn và Hà Lan lớn lên cùng tiếng ve râm ran, cùng những buổi trưa trốn nhà đi hái sim đến tím cả môi."),
                        ("Trang 2 — Đôi mắt biếc", "Hà Lan có đôi mắt đẹp lạ lùng, sâu thẳm và trong veo như mặt hồ mùa thu. Ngạn không biết từ bao giờ mình đã xem đôi mắt ấy là cả thế giới tuổi thơ.")
                    ]),
                new SampleBookSpec(
                    Title: "Nhà Giả Kim",
                    ISBN: "9786043651409",
                    CategorySlug: "van-hoc",
                    Publisher: "NXB Hội Nhà Văn",
                    Author: "Paulo Coelho",
                    Price: 79_000,
                    Year: 2024,
                    Pages: 228,
                    Stock: 42,
                    Cover: "/figma/e079dd19189d3682.png",
                    Description: "Hành trình phiêu lưu của chàng chăn cừu Santiago đi tìm kho báu ở Kim Tự Tháp Ai Cập, qua đó lắng nghe trái tim và theo đuổi vận mệnh của chính mình.",
                    Previews:
                    [
                        ("Lời mở đầu", "Khi bạn thực sự khao khát một điều gì đó, cả vũ trụ sẽ hợp lực giúp bạn đạt được nó."),
                        ("Phần I — Chàng chăn cừu Santiago", "Cậu tên là Santiago. Khi hoàng hôn buông xuống, cậu lùa đàn cừu đến một ngôi nhà thờ bỏ hoang, nơi có cây sung dâu mọc xuyên qua mái vòm cổ kính.")
                    ]),
                new SampleBookSpec(
                    Title: "Rừng Na Uy",
                    ISBN: "9786049915321",
                    CategorySlug: "van-hoc",
                    Publisher: "NXB Hội Nhà Văn",
                    Author: "Haruki Murakami",
                    Price: 145_000,
                    Year: 2023,
                    Pages: 552,
                    Stock: 18,
                    Cover: "/figma/c66a5794841e4dbe.png",
                    Description: "Tiểu thuyết kinh điển về tuổi trẻ, nỗi cô đơn, tình yêu và sự mất mát của Toru Watanabe giữa Tokyo cuối thập niên 1960.",
                    Previews:
                    [
                        ("Chương 1 — Ký ức trên chuyến bay", "Khi chiếc Boeing 747 hạ cánh xuống sân bay Hamburg, giai điệu bài Norwegian Wood vang lên khe khẽ từ loa khoang hành khách, đưa ký ức mười tám năm trước ùa về.")
                    ]),
                new SampleBookSpec(
                    Title: "Tâm Lý Học Về Tiền",
                    ISBN: "9786043448214",
                    CategorySlug: "kinh-te",
                    Publisher: "NXB Thế Giới",
                    Author: "Morgan Housel",
                    Price: 189_000,
                    Year: 2024,
                    Pages: 384,
                    Stock: 28,
                    Cover: "/figma/d6addfb27393c8ec.png",
                    Description: "19 câu chuyện ngắn gọn, sắc bén lý giải những cách nghĩ kỳ lạ của con người về tiền bạc và cách xây dựng sự giàu có bền vững.",
                    Previews:
                    [
                        ("Chương 1 — Không ai điên rồ cả", "Trải nghiệm cá nhân của mỗi người về tiền bạc chỉ chiếm khoảng 0,00000001% những gì đã diễn ra trên thế giới, nhưng lại quyết định đến 80% cách chúng ta nhìn nhận thế giới vận hành."),
                        ("Chương 2 — May mắn & Rủi ro", "Mọi kết quả tài chính lớn đều chịu tác động của hai lực lượng song sinh mà con người thường đánh giá thấp: may mắn và rủi ro.")
                    ]),
                new SampleBookSpec(
                    Title: "Thói Quen Nguyên Tử (Atomic Habits)",
                    ISBN: "9786043185027",
                    CategorySlug: "ky-nang-song",
                    Publisher: "NXB Thế Giới",
                    Author: "James Clear",
                    Price: 168_000,
                    Year: 2024,
                    Pages: 396,
                    Stock: 30,
                    Cover: "/figma/e0f4651716c7d84f.png",
                    Description: "Phương pháp thực tế giúp xây dựng thói quen tốt, loại bỏ thói quen xấu bằng những thay đổi nhỏ chỉ 1% mỗi ngày.",
                    Previews:
                    [
                        ("Sức mạnh của 1% mỗi ngày", "Nếu mỗi ngày bạn tốt hơn 1% trong suốt một năm, bạn sẽ giỏi hơn gấp 37 lần vào cuối năm. Thói quen chính là lãi kép của quá trình phát triển bản thân.")
                    ]),
                new SampleBookSpec(
                    Title: "Đắc Nhân Tâm",
                    ISBN: "9786043359107",
                    CategorySlug: "ky-nang-song",
                    Publisher: "NXB Tổng Hợp TP.HCM",
                    Author: "Dale Carnegie",
                    Price: 86_000,
                    Year: 2024,
                    Pages: 320,
                    Stock: 45,
                    Cover: "/figma/9c506e4fc79e3ba8.png",
                    Description: "Cuốn sách nghệ thuật giao tiếp và ứng xử vượt thời gian, giúp bạn thấu hiểu con người và tạo dựng mối quan hệ bền chặt.",
                    Previews:
                    [
                        ("Nguyên tắc 1 — Không chỉ trích, oán trách", "Sự chỉ trích thường không mang lại kết quả lâu dài bởi nó đẩy người khác vào thế phòng thủ. Thay vào đó, hãy thử đặt mình vào hoàn cảnh của đối phương để thấu hiểu.")
                    ]),
                new SampleBookSpec(
                    Title: "Làm Ra Làm, Chơi Ra Chơi (Deep Work)",
                    ISBN: "9786043497014",
                    CategorySlug: "kinh-te",
                    Publisher: "NXB Thế Giới",
                    Author: "Cal Newport",
                    Price: 135_000,
                    Year: 2023,
                    Pages: 312,
                    Stock: 4,
                    Cover: "/figma/a99ae38b7de3c6ba.png",
                    Description: "Cẩm nang rèn luyện khả năng tập trung sâu không xao nhãng để tạo ra giá trị vượt trội trong kỷ nguyên số.",
                    Previews: []),
                new SampleBookSpec(
                    Title: "Sapiens — Lược Sử Loài Người",
                    ISBN: "9786043612097",
                    CategorySlug: "kinh-te",
                    Publisher: "NXB Thế Giới",
                    Author: "Yuval Noah Harari",
                    Price: 245_000,
                    Year: 2024,
                    Pages: 560,
                    Stock: 22,
                    Cover: "/figma/544ab3700612bf5c.png",
                    Description: "Hành trình kỳ vĩ của loài Homo Sapiens từ thời kỳ săn bắt hái lượm đến cách mạng nông nghiệp, khoa học và công nghệ hiện đại.",
                    Previews: []),
                new SampleBookSpec(
                    Title: "Hoàng Tử Bé",
                    ISBN: "9786042289108",
                    CategorySlug: "thieu-nhi",
                    Publisher: "NXB Kim Đồng",
                    Author: "Antoine de Saint-Exupéry",
                    Price: 68_000,
                    Year: 2024,
                    Pages: 128,
                    Stock: 36,
                    Cover: "/figma/3cce24e027dd38a8.png",
                    Description: "Tác phẩm thiếu nhi kinh điển dành cho mọi lứa tuổi về tình bạn, trách nhiệm và cách nhìn thế giới bằng trái tim.",
                    Previews: []),
                new SampleBookSpec(
                    Title: "Dế Mèn Phiêu Lưu Ký",
                    ISBN: "9786042214322",
                    CategorySlug: "thieu-nhi",
                    Publisher: "NXB Kim Đồng",
                    Author: "Tô Hoài",
                    Price: 58_000,
                    Year: 2023,
                    Pages: 164,
                    Stock: 25,
                    Cover: "/figma/4983b31f0987e1f8.png",
                    Description: "Hành trình trưởng thành đầy thú vị và giàu bài học nhân văn của chú Dế Mèn qua thế giới loài vật sống động.",
                    Previews: []),
                new SampleBookSpec(
                    Title: "English Grammar in Use (5th Edition)",
                    ISBN: "9781108457651",
                    CategorySlug: "ngoai-ngu",
                    Publisher: "NXB Trẻ",
                    Author: "Raymond Murphy",
                    Price: 215_000,
                    Year: 2024,
                    Pages: 380,
                    Stock: 16,
                    Cover: "/figma/5c9d8b7fe4db541e.png",
                    Description: "Tài liệu tự học và thực hành ngữ pháp tiếng Anh trình độ trung cấp được tin dùng trên toàn thế giới.",
                    Previews: []),
                new SampleBookSpec(
                    Title: "Doraemon — Truyện Ngắn Tập 1",
                    ISBN: "9786042180016",
                    CategorySlug: "truyen-tranh",
                    Publisher: "NXB Kim Đồng",
                    Author: "Fujiko F. Fujio",
                    Price: 25_000,
                    Year: 2024,
                    Pages: 192,
                    Stock: 50,
                    Cover: "/figma/c548b33d328740c8.png",
                    Description: "Những câu chuyện hài hước, ấm áp về chú mèo máy Doraemon đến từ tương lai và cậu bạn Nobita hậu đậu.",
                    Previews: []),
                new SampleBookSpec(
                    Title: "Cẩm Nang Ôn Luyện Ngữ Văn THPT",
                    ISBN: "9786043901122",
                    CategorySlug: "giao-khoa",
                    Publisher: "NXB Lao Động",
                    Author: "Nguyễn Nhật Ánh",
                    Price: 95_000,
                    Year: 2025,
                    Pages: 268,
                    Stock: 3,
                    Cover: "/figma/d3cd7bef2c5802ec.png",
                    Description: "Tổng hợp kiến thức trọng tâm, dàn ý nghị luận xã hội và nghị luận văn học bám sát chương trình phổ thông mới.",
                    Previews: []),
                new SampleBookSpec(
                    Title: "The Little Prince (English Edition)",
                    ISBN: "9780156012195",
                    CategorySlug: "sach-ngoai-van",
                    Publisher: "NXB Thế Giới",
                    Author: "Antoine de Saint-Exupéry",
                    Price: 128_000,
                    Year: 2024,
                    Pages: 112,
                    Stock: 14,
                    Cover: "/figma/dee95d0f03ada3b6.png",
                    Description: "Ấn bản tiếng Anh nguyên tác kèm tranh minh họa màu nước cổ điển của tác giả Antoine de Saint-Exupéry.",
                    Previews: [])
            };

            foreach (var spec in sampleSpecs)
            {
                var book = new Book
                {
                    CategoryId = ResolveCat(spec.CategorySlug),
                    PublisherId = existingPublishers[spec.Publisher].Id,
                    ISBN = spec.ISBN,
                    Title = spec.Title,
                    Description = spec.Description,
                    Price = spec.Price,
                    CoverImageUrl = spec.Cover,
                    PublicationYear = spec.Year,
                    Pages = spec.Pages,
                    Status = "ACTIVE",
                    CreatedAt = now,
                    UpdatedAt = now
                };

                book.BookAuthors.Add(new BookAuthor
                {
                    AuthorId = existingAuthors[spec.Author].Id
                });

                book.Inventory = new Inventory
                {
                    QuantityOnHand = spec.Stock,
                    QuantityReserved = 0,
                    LowStockThreshold = 5,
                    UpdatedAt = now
                };

                for (var i = 0; i < spec.Previews.Length; i++)
                {
                    book.PreviewPages.Add(new BookPreviewPage
                    {
                        PageNumber = i + 1,
                        Title = spec.Previews[i].Title,
                        Content = spec.Previews[i].Content,
                        CreatedAt = now,
                        UpdatedAt = now
                    });
                }

                db.Books.Add(book);
            }

            await db.SaveChangesAsync(cancellationToken);
            logger.LogInformation("DbSeeder seeded {Count} sample books with inventory and preview pages.", sampleSpecs.Length);
        }

        // 3. Seed starter Promotions ONLY if Promotions table is empty
        if (!await db.Promotions.AnyAsync(cancellationToken))
        {
            db.Promotions.AddRange(
                new Promotion
                {
                    Code = "BOOK20",
                    DiscountType = "PERCENT",
                    DiscountValue = 20,
                    MinOrderAmount = 150_000,
                    StartAt = now.AddDays(-1),
                    EndAt = now.AddYears(1),
                    UsageLimit = 500,
                    UsedCount = 0,
                    IsActive = true,
                    CreatedAt = now
                },
                new Promotion
                {
                    Code = "CHAO2026",
                    DiscountType = "FIXED",
                    DiscountValue = 25_000,
                    MinOrderAmount = 100_000,
                    StartAt = now.AddDays(-1),
                    EndAt = now.AddYears(1),
                    UsageLimit = 300,
                    UsedCount = 0,
                    IsActive = true,
                    CreatedAt = now
                });

            await db.SaveChangesAsync(cancellationToken);
            logger.LogInformation("DbSeeder seeded 2 starter promotions (BOOK20, CHAO2026).");
        }
    }

    private sealed record SampleBookSpec(
        string Title,
        string ISBN,
        string CategorySlug,
        string Publisher,
        string Author,
        long Price,
        short Year,
        int Pages,
        int Stock,
        string Cover,
        string Description,
        (string Title, string Content)[] Previews);
}
