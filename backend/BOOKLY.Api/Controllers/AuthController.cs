using BOOKLY.Api.Constants;
using BOOKLY.Api.Data;
using BOOKLY.Api.DTOs.Auth;
using BOOKLY.Api.Entities;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BOOKLY.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SignInManager<ApplicationUser> _signInManager;
    private readonly RoleManager<ApplicationRole> _roleManager;
    private readonly ApplicationDbContext _context;
    private readonly IAntiforgery _antiforgery;
    private readonly ILogger<AuthController> _logger;

    public AuthController(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        RoleManager<ApplicationRole> roleManager,
        ApplicationDbContext context,
        IAntiforgery antiforgery,
        ILogger<AuthController> logger)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _roleManager = roleManager;
        _context = context;
        _antiforgery = antiforgery;
        _logger = logger;
    }

    /// <summary>
    /// Generates and returns an Antiforgery (CSRF) token, while setting the HTTP-only antiforgery cookie.
    /// The client application should include this token in the 'X-CSRF-TOKEN' header for state-changing requests.
    /// </summary>
    [HttpGet("csrf-token")]
    public IActionResult GetCsrfToken()
    {
        var tokens = _antiforgery.GetAndStoreTokens(HttpContext);
        return Ok(new
        {
            csrfToken = tokens.RequestToken,
            headerName = "X-CSRF-TOKEN"
        });
    }

    /// <summary>
    /// Registers a new user account with default 'Customer' role inside an atomic database transaction.
    /// Requires a valid Antiforgery (CSRF) token supplied in the 'X-CSRF-TOKEN' header along with the antiforgery cookie.
    /// </summary>
    [HttpPost("register")]
    [ValidateAntiForgeryToken]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    public async Task<IActionResult> Register([FromBody] RegisterDto dto)
    {
        if (!ModelState.IsValid)
        {
            return BadRequest(new
            {
                status = "validation_error",
                message = "Dữ liệu đăng ký không hợp lệ.",
                errors = ModelState.Values
                    .SelectMany(v => v.Errors)
                    .Select(e => e.ErrorMessage)
            });
        }

        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();

        // 1. Check if email already exists
        var existingUser = await _userManager.FindByEmailAsync(normalizedEmail);
        if (existingUser != null)
        {
            return Conflict(new
            {
                status = "email_taken",
                message = "Email này đã được sử dụng. Vui lòng chọn một email khác hoặc đăng nhập."
            });
        }

        // 2. Verify that the default 'Customer' role exists
        const string defaultRole = "Customer";
        if (!await _roleManager.RoleExistsAsync(defaultRole))
        {
            _logger.LogError("Default role '{Role}' does not exist in database.", defaultRole);
            return StatusCode(StatusCodes.Status500InternalServerError, new
            {
                status = "server_error",
                message = "Lỗi hệ thống: Vai trò người dùng mặc định chưa được cấu hình."
            });
        }

        // 3. Create user entity
        var user = new ApplicationUser
        {
            UserName = normalizedEmail,
            Email = normalizedEmail,
            FullName = dto.FullName.Trim(),
            Status = "ACTIVE",
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        // 4. Execute user creation and role assignment within an EF Core transaction to ensure atomicity
        await using var transaction = await _context.Database.BeginTransactionAsync();
        try
        {
            var createResult = await _userManager.CreateAsync(user, dto.Password);
            if (!createResult.Succeeded)
            {
                await transaction.RollbackAsync();
                return BadRequest(new
                {
                    status = "registration_failed",
                    message = "Không thể tạo tài khoản người dùng.",
                    errors = createResult.Errors.Select(e => e.Description)
                });
            }

            var roleResult = await _userManager.AddToRoleAsync(user, defaultRole);
            if (!roleResult.Succeeded)
            {
                await transaction.RollbackAsync();
                return BadRequest(new
                {
                    status = "role_assignment_failed",
                    message = "Không thể gán quyền cho người dùng.",
                    errors = roleResult.Errors.Select(e => e.Description)
                });
            }

            await transaction.CommitAsync();

            _logger.LogInformation("User '{Email}' (Id: {UserId}) registered successfully with role '{Role}'.",
                user.Email, user.Id, defaultRole);

            var response = new RegisterResponseDto
            {
                UserId = user.Id,
                FullName = user.FullName,
                Email = user.Email!,
                Role = defaultRole,
                Message = "Đăng ký tài khoản thành công!"
            };

            return StatusCode(StatusCodes.Status201Created, response);
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync();
            _logger.LogError(ex, "Unexpected error occurred during registration for {Email}", dto.Email);
            return StatusCode(StatusCodes.Status500InternalServerError, new
            {
                status = "server_error",
                message = "Đã xảy ra lỗi máy chủ trong quá trình xử lý đăng ký. Vui lòng thử lại sau."
            });
        }
    }

    /// <summary>
    /// Authenticates a user using email and password, and issues an HttpOnly authentication cookie.
    /// Requires a valid CSRF token in the 'X-CSRF-TOKEN' header along with the antiforgery cookie.
    /// </summary>
    [HttpPost("login")]
    [ValidateAntiForgeryToken]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    public async Task<IActionResult> Login([FromBody] LoginDto dto)
    {
        if (!ModelState.IsValid)
        {
            return BadRequest(new
            {
                status = "validation_error",
                message = "Dữ liệu đăng nhập không hợp lệ.",
                errors = ModelState.Values
                    .SelectMany(v => v.Errors)
                    .Select(e => e.ErrorMessage)
            });
        }

        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();

        // 1. Find user by email
        var user = await _userManager.FindByEmailAsync(normalizedEmail);
        if (user == null)
        {
            // Generic error message to prevent account enumeration
            return Unauthorized(new
            {
                status = "invalid_credentials",
                message = "Email hoặc mật khẩu không chính xác."
            });
        }

        // 2. Check user status (must be ACTIVE)
        if (!string.Equals(user.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
        {
            _logger.LogWarning("Login attempt for non-active account '{Email}' with status '{Status}'.", user.Email, user.Status);
            // Generic error message to avoid revealing account status or existence
            return Unauthorized(new
            {
                status = "invalid_credentials",
                message = "Email hoặc mật khẩu không chính xác."
            });
        }

        // 3. Attempt password sign-in with lockoutOnFailure: true
        var result = await _signInManager.PasswordSignInAsync(
            user,
            dto.Password,
            isPersistent: dto.RememberMe,
            lockoutOnFailure: true);

        if (result.IsLockedOut)
        {
            _logger.LogWarning("User account '{Email}' is locked out.", user.Email);
            return StatusCode(StatusCodes.Status423Locked, new
            {
                status = "account_locked",
                message = "Tài khoản tạm thời bị khóa do đăng nhập sai nhiều lần. Vui lòng thử lại sau 15 phút."
            });
        }

        if (!result.Succeeded)
        {
            return Unauthorized(new
            {
                status = "invalid_credentials",
                message = "Email hoặc mật khẩu không chính xác."
            });
        }

        // 4. Fetch user roles
        var roles = await _userManager.GetRolesAsync(user);
        var primaryRole = roles.FirstOrDefault() ?? "Customer";

        _logger.LogInformation("User '{Email}' (Id: {UserId}) logged in successfully with role '{Role}'.",
            user.Email, user.Id, primaryRole);

        var response = new LoginResponseDto
        {
            UserId = user.Id,
            FullName = user.FullName,
            Email = user.Email!,
            Role = primaryRole,
            Message = "Đăng nhập thành công!"
        };

        return Ok(response);
    }

    /// <summary>
    /// Retrieves the profile information of the currently authenticated user based on the HttpOnly cookie.
    /// Does not require CSRF token because this is a read-only idempotent operation.
    /// </summary>
    [HttpGet("me")]
    [Authorize]
    public async Task<IActionResult> GetCurrentUser()
    {
        // 1. Retrieve the current user from the ClaimsPrincipal identity
        var user = await _userManager.GetUserAsync(User);
        if (user == null)
        {
            _logger.LogWarning("Authenticated user claim present but user record not found in database.");
            return Unauthorized(new
            {
                status = "unauthorized",
                message = "Người dùng không tồn tại hoặc phiên đăng nhập không hợp lệ."
            });
        }

        // 2. Check if the user account is still ACTIVE
        if (!string.Equals(user.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
        {
            _logger.LogWarning("User '{Email}' (Id: {UserId}) attempted to access /api/auth/me with inactive status '{Status}'.",
                user.Email, user.Id, user.Status);
            return Unauthorized(new
            {
                status = "account_inactive",
                message = "Tài khoản của bạn đã bị vô hiệu hóa hoặc không còn hoạt động."
            });
        }

        // 3. Retrieve actual role(s) from Identity (not hardcoded)
        var roles = await _userManager.GetRolesAsync(user);
        var primaryRole = roles.FirstOrDefault() ?? "Customer";

        var response = new CurrentUserResponseDto
        {
            UserId = user.Id,
            FullName = user.FullName,
            Email = user.Email ?? string.Empty,
            Role = primaryRole,
            Status = user.Status
        };

        return Ok(response);
    }

    /// <summary>
    /// Signs out the currently authenticated user and clears the 'BOOKLY.Auth' cookie from the client.
    /// Requires an authenticated session and a valid CSRF token in the 'X-CSRF-TOKEN' header.
    /// </summary>
    [HttpPost("logout")]
    [Authorize]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Logout()
    {
        try
        {
            var userId = _userManager.GetUserId(User);
            await _signInManager.SignOutAsync();

            _logger.LogInformation("User (Id: {UserId}) logged out successfully.", userId);

            return Ok(new
            {
                message = "Đăng xuất thành công."
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unexpected error occurred during user logout.");
            return StatusCode(StatusCodes.Status500InternalServerError, new
            {
                status = "server_error",
                message = "Đã xảy ra lỗi máy chủ trong quá trình xử lý đăng xuất. Vui lòng thử lại sau."
            });
        }
    }
}
