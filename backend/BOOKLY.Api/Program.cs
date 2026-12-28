using System.Reflection;
using System.Security.Claims;
using System.Threading.RateLimiting;
using BOOKLY.Api.Constants;
using BOOKLY.Api.Data;
using BOOKLY.Api.Entities;
using BOOKLY.Api.Infrastructure;
using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container with Development-only controller routing convention
builder.Services.AddControllersWithViews(options =>
{
    options.Conventions.Add(new DevelopmentOnlyControllerConvention(builder.Environment.IsDevelopment()));
});

// Register User Role Service
builder.Services.AddScoped<IUserRoleService, UserRoleService>();

// Register Category Service
builder.Services.AddScoped<ICategoryService, CategoryService>();

// Register Book Service
builder.Services.AddScoped<IBookService, BookService>();

// Register Inventory Service
builder.Services.AddScoped<IInventoryService, InventoryService>();

// Register Cart Service
builder.Services.AddScoped<ICartService, CartService>();

// Register Settings Service
builder.Services.AddScoped<ISettingsService, SettingsService>();

// Register Order Service & Background Expiration Worker
builder.Services.AddScoped<IOrderService, OrderService>();
builder.Services.AddHostedService<OrderExpirationHostedService>();

// Configure unified media upload storage (Local disk or Cloudinary)
builder.Services.Configure<StorageOptions>(
    builder.Configuration.GetSection(StorageOptions.SectionName));
builder.Services.AddHttpClient(CloudinaryFileStorageService.HttpClientName, client =>
{
    client.Timeout = TimeSpan.FromSeconds(30);
});
builder.Services.AddScoped<LocalFileStorageService>();
builder.Services.AddScoped<CloudinaryFileStorageService>();
builder.Services.AddScoped<IFileStorageService>(sp =>
{
    var storageOptions = sp.GetRequiredService<IOptions<StorageOptions>>().Value;
    return string.Equals(storageOptions.Provider, "Cloudinary", StringComparison.OrdinalIgnoreCase)
        ? sp.GetRequiredService<CloudinaryFileStorageService>()
        : sp.GetRequiredService<LocalFileStorageService>();
});

// Configure transactional Email & 6-digit OTP verification services (Console dev fallback or SMTP)
builder.Services.Configure<EmailOptions>(
    builder.Configuration.GetSection(EmailOptions.SectionName));
builder.Services.AddScoped<ConsoleEmailService>();
builder.Services.AddScoped<SmtpEmailService>();
builder.Services.AddScoped<IEmailService>(sp =>
{
    var emailOptions = sp.GetRequiredService<IOptions<EmailOptions>>().Value;
    return string.Equals(emailOptions.Provider, "Smtp", StringComparison.OrdinalIgnoreCase)
        ? sp.GetRequiredService<SmtpEmailService>()
        : sp.GetRequiredService<ConsoleEmailService>();
});
builder.Services.AddScoped<IEmailOtpService, EmailOtpService>();

// Configure Database Context
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseSqlServer(connectionString));

// Configure Identity Core with ApplicationUser (int key) and ApplicationRole (int key)
builder.Services.AddIdentityCore<ApplicationUser>(options =>
{
    // Password policy
    options.Password.RequiredLength = 8;
    options.Password.RequireDigit = true;
    options.Password.RequireLowercase = true;
    options.Password.RequireUppercase = false;
    options.Password.RequireNonAlphanumeric = false;

    // User options
    options.User.RequireUniqueEmail = true;

    // Lockout options
    options.Lockout.AllowedForNewUsers = true;
    options.Lockout.MaxFailedAccessAttempts = 5;
    options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
})
.AddRoles<ApplicationRole>()
.AddEntityFrameworkStores<ApplicationDbContext>()
.AddSignInManager()
.AddDefaultTokenProviders();

// Configure HttpOnly Cookie Authentication
builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = IdentityConstants.ApplicationScheme;
    options.DefaultChallengeScheme = IdentityConstants.ApplicationScheme;
    options.DefaultSignInScheme = IdentityConstants.ApplicationScheme;
})
.AddCookie(IdentityConstants.ApplicationScheme, options =>
{
    options.Cookie.Name = "BOOKLY.Auth";
    options.Cookie.HttpOnly = true;
    options.Cookie.Path = "/";
    options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
        ? CookieSecurePolicy.SameAsRequest
        : CookieSecurePolicy.Always;
    options.Cookie.SameSite = SameSiteMode.Lax;
    options.ExpireTimeSpan = TimeSpan.FromHours(8);
    options.SlidingExpiration = true;

    // Return 401 Unauthorized for API requests instead of redirecting to login page
    options.Events.OnRedirectToLogin = context =>
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return Task.CompletedTask;
    };

    // Return 403 Forbidden for API requests instead of redirecting to access denied page
    options.Events.OnRedirectToAccessDenied = context =>
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        return Task.CompletedTask;
    };

    // Real-time account status and security stamp validation on every authenticated request
    options.Events.OnValidatePrincipal = async context =>
    {
        if (context.Principal?.Identity?.IsAuthenticated != true)
        {
            return;
        }

        var userIdStr = context.Principal.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(userIdStr) || !int.TryParse(userIdStr, out var userId))
        {
            context.RejectPrincipal();
            await context.HttpContext.SignOutAsync(IdentityConstants.ApplicationScheme);
            return;
        }

        try
        {
            var dbContext = context.HttpContext.RequestServices.GetRequiredService<ApplicationDbContext>();
            var userRecord = await dbContext.Users
                .AsNoTracking()
                .Where(u => u.Id == userId)
                .Select(u => new { u.Status, u.SecurityStamp })
                .FirstOrDefaultAsync();

            if (userRecord == null || !string.Equals(userRecord.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
            {
                context.RejectPrincipal();
                await context.HttpContext.SignOutAsync(IdentityConstants.ApplicationScheme);
                return;
            }

            // Dynamically resolve Identity's configured SecurityStampClaimType
            var identityOptions = context.HttpContext.RequestServices
                .GetRequiredService<IOptions<IdentityOptions>>().Value;
            var securityStampClaimType = identityOptions.ClaimsIdentity.SecurityStampClaimType;

            var cookieSecurityStamp = context.Principal.FindFirst(securityStampClaimType)?.Value;

            // Strict Validation: If SecurityStamp claim is missing or empty in the cookie -> REJECT!
            if (string.IsNullOrWhiteSpace(cookieSecurityStamp))
            {
                context.RejectPrincipal();
                await context.HttpContext.SignOutAsync(IdentityConstants.ApplicationScheme);
                return;
            }

            // SecurityStamp mismatch check
            if (!string.Equals(cookieSecurityStamp, userRecord.SecurityStamp, StringComparison.Ordinal))
            {
                // Security stamp changed (e.g. role changed, password reset, or session revoked)
                context.RejectPrincipal();
                await context.HttpContext.SignOutAsync(IdentityConstants.ApplicationScheme);
                return;
            }
        }
        catch (Exception ex)
        {
            var logger = context.HttpContext.RequestServices
                .GetRequiredService<ILoggerFactory>()
                .CreateLogger("CookieSecurityValidator");
            logger.LogError(ex, "Database connection error during cookie validation for UserId {UserId}. Denying access (fail-secure).", userId);

            // Fail-secure: Deny access if account cannot be verified
            context.RejectPrincipal();
        }
    };
});

// Configure Authorization Policies matching AppRoles
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy(AppPolicies.RequireCustomer, policy =>
        policy.RequireRole(AppRoles.Customer));

    options.AddPolicy(AppPolicies.RequireStaff, policy =>
        policy.RequireRole(AppRoles.Staff));

    options.AddPolicy(AppPolicies.RequireAdmin, policy =>
        policy.RequireRole(AppRoles.Admin));

    options.AddPolicy(AppPolicies.RequireStaffOrAdmin, policy =>
        policy.RequireRole(AppRoles.Staff, AppRoles.Admin));
});

// Configure Antiforgery (CSRF) Protection
builder.Services.AddAntiforgery(options =>
{
    options.HeaderName = "X-CSRF-TOKEN";
    options.Cookie.Name = "BOOKLY.Antiforgery";
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Lax;
    options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
        ? CookieSecurePolicy.SameAsRequest
        : CookieSecurePolicy.Always;
});

// Configure CORS from appsettings (Cors:AllowedOrigins) with local Vite fallback
const string corsPolicyName = "AllowConfiguredFrontend";
var configuredCorsOrigins = builder.Configuration
    .GetSection("Cors:AllowedOrigins")
    .Get<string[]>()
    ?.Where(origin => !string.IsNullOrWhiteSpace(origin))
    .Select(origin => origin.Trim().TrimEnd('/'))
    .Distinct(StringComparer.OrdinalIgnoreCase)
    .ToArray();

var allowedOrigins = configuredCorsOrigins is { Length: > 0 }
    ? configuredCorsOrigins
    : ["http://localhost:5173"];

builder.Services.AddCors(options =>
{
    options.AddPolicy(corsPolicyName, policy =>
    {
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

// Configure Forwarded Headers for running behind Nginx / Cloud Reverse Proxy HTTPS
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

// Configure Rate Limiting for sensitive authentication and upload endpoints
var isTestingEnv = builder.Environment.IsEnvironment("Testing");
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, cancellationToken) =>
    {
        context.HttpContext.Response.ContentType = "application/json; charset=utf-8";
        await context.HttpContext.Response.WriteAsJsonAsync(new
        {
            status = "rate_limited",
            message = "Bạn đang gửi yêu cầu quá nhanh. Vui lòng thử lại sau ít phút."
        }, cancellationToken);
    };

    options.AddPolicy(RateLimitPolicies.Auth, httpContext =>
    {
        var ip = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        return RateLimitPartition.GetFixedWindowLimiter(ip, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = isTestingEnv ? 1000 : 25,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0,
            AutoReplenishment = true
        });
    });

    options.AddPolicy(RateLimitPolicies.Upload, httpContext =>
    {
        var ip = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        return RateLimitPartition.GetFixedWindowLimiter(ip, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = isTestingEnv ? 1000 : 40,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0,
            AutoReplenishment = true
        });
    });
});

// Configure Swagger / OpenAPI with XML documentation
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    var xmlFileName = $"{Assembly.GetExecutingAssembly().GetName().Name}.xml";
    var xmlFilePath = Path.Combine(AppContext.BaseDirectory, xmlFileName);
    if (File.Exists(xmlFilePath))
    {
        options.IncludeXmlComments(xmlFilePath);
    }
});

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "BOOKLY API v1");
        options.RoutePrefix = "swagger";
    });
}

// 0. Trust X-Forwarded-For / X-Forwarded-Proto headers from reverse proxy (Nginx / Cloudflare)
app.UseForwardedHeaders();

// 0.5 Attach baseline HTTP security headers
app.Use(async (context, next) =>
{
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["X-Frame-Options"] = "DENY";
    context.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    await next();
});

// 1. UseCors must be executed before exception handler & authentication so CORS headers are attached to 401/403/500 responses
app.UseCors(corsPolicyName);

// 1.5 Serve locally uploaded image assets (wwwroot/uploads or configured Storage:LocalPath)
var configuredStorage = app.Services.GetRequiredService<IOptions<StorageOptions>>().Value;
var localUploadRoot = LocalFileStorageService.ResolveLocalRoot(app.Environment, configuredStorage);
Directory.CreateDirectory(localUploadRoot);
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(localUploadRoot),
    RequestPath = LocalFileStorageService.NormalizePublicBasePath(configuredStorage.PublicBasePath)
});

// 2. Global Exception Handler returns uniform JSON for unhandled server errors without leaking stack traces
app.UseExceptionHandler(errorApp =>
{
    errorApp.Run(async context =>
    {
        var exceptionFeature = context.Features.Get<IExceptionHandlerFeature>();
        if (exceptionFeature?.Error != null)
        {
            var logger = context.RequestServices
                .GetRequiredService<ILoggerFactory>()
                .CreateLogger("GlobalExceptionHandler");
            logger.LogError(
                exceptionFeature.Error,
                "Unhandled exception while processing {Method} {Path}",
                context.Request.Method,
                context.Request.Path);
        }

        context.Response.StatusCode = StatusCodes.Status500InternalServerError;
        context.Response.ContentType = "application/json; charset=utf-8";
        await context.Response.WriteAsJsonAsync(new
        {
            status = "server_error",
            message = "Đã xảy ra lỗi máy chủ. Vui lòng thử lại sau."
        });
    });
});

// 3. Rate limiting, Authentication, and Authorization
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

// 4. Map controller endpoints
app.MapControllers();

// 5. Optional automatic EF Core schema bootstrap & migration on startup (enabled in Docker/Cloud Server via Database__AutoMigrate=true)
if (app.Configuration.GetValue<bool>("Database:AutoMigrate"))
{
    using var migrateScope = app.Services.CreateScope();
    var db = migrateScope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    var bootstrapLogger = migrateScope.ServiceProvider
        .GetRequiredService<ILoggerFactory>()
        .CreateLogger("DatabaseBootstrapper");
    await DatabaseBootstrapper.EnsureDatabaseReadyAsync(db, bootstrapLogger);
}

// 6. Ensure core roles and default system settings exist idempotently
await DbSeeder.SeedAsync(app.Services, app.Configuration, app.Environment);

app.Run();

public partial class Program { }
