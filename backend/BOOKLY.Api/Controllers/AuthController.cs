using BOOKLY.Api.Data;
using BOOKLY.Api.DTOs.Auth;
using BOOKLY.Api.Entities;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace BOOKLY.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly RoleManager<ApplicationRole> _roleManager;
    private readonly ApplicationDbContext _context;
    private readonly IAntiforgery _antiforgery;
    private readonly ILogger<AuthController> _logger;

    public AuthController(
        UserManager<ApplicationUser> userManager,
        RoleManager<ApplicationRole> roleManager,
        ApplicationDbContext context,
        IAntiforgery antiforgery,
        ILogger<AuthController> logger)
    {
        _userManager = userManager;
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
}
