using BOOKLY.Api.Constants;
using BOOKLY.Api.Data;
using BOOKLY.Api.DTOs.Auth;
using BOOKLY.Api.Entities;
using BOOKLY.Api.Services;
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
    private readonly IEmailOtpService _emailOtpService;
    private readonly ILogger<AuthController> _logger;

    public AuthController(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        RoleManager<ApplicationRole> roleManager,
        ApplicationDbContext context,
        IAntiforgery antiforgery,
        IEmailOtpService emailOtpService,
        ILogger<AuthController> logger)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _roleManager = roleManager;
        _context = context;
        _antiforgery = antiforgery;
        _emailOtpService = emailOtpService;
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
    /// Sends a 6-digit email verification OTP before creating a new Customer account.
    /// Rejects emails that are already registered and enforces a 60-second resend cooldown.
    /// </summary>
    [HttpPost("register/send-otp")]
    [ValidateAntiForgeryToken]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    public async Task<IActionResult> SendRegisterOtp(
        [FromBody] SendEmailOtpDto dto,
        CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return BadRequest(new
            {
                status = "validation_error",
                message = "Địa chỉ email không hợp lệ.",
                errors = ModelState.Values
                    .SelectMany(v => v.Errors)
                    .Select(e => e.ErrorMessage)
            });
        }

        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();
        var existingUser = await _userManager.FindByEmailAsync(normalizedEmail);
        if (existingUser != null)
        {
            return Conflict(new
            {
                status = "email_taken",
                message = "Email này đã được sử dụng. Vui lòng chọn email khác hoặc đăng nhập."
            });
        }

        var sendResult = await _emailOtpService.IssueAndSendOtpAsync(
            normalizedEmail,
            EmailOtpPurposes.Register,
            cancellationToken);

        if (sendResult.CooldownActive)
        {
            return StatusCode(StatusCodes.Status429TooManyRequests, new
            {
                status = "cooldown",
                retryAfterSeconds = sendResult.RetryAfterSeconds,
                message = sendResult.ErrorMessage
            });
        }

        if (!sendResult.Succeeded)
        {
            return StatusCode(StatusCodes.Status502BadGateway, new
            {
                status = "email_delivery_failed",
                message = sendResult.ErrorMessage ?? "Không thể gửi email xác thực lúc này."
            });
        }

        return Ok(new
        {
            status = "otp_sent",
            message = $"Đã gửi mã xác thực 6 chữ số tới {normalizedEmail}. Mã có hiệu lực trong {EmailOtpService.OtpExpiryMinutes} phút.",
            expiresInSeconds = EmailOtpService.OtpExpiryMinutes * 60,
            cooldownSeconds = EmailOtpService.ResendCooldownSeconds
        });
    }

    /// <summary>
    /// Registers a new user account with default 'Customer' role after verifying a valid 6-digit email OTP.
    /// Executes OTP consumption, user creation, and role assignment inside an atomic database transaction.
    /// </summary>
    [HttpPost("register")]
    [ValidateAntiForgeryToken]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    public async Task<IActionResult> Register(
        [FromBody] RegisterDto dto,
        CancellationToken cancellationToken)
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

        // 2. Verify 6-digit email OTP
        var otpResult = await _emailOtpService.VerifyOtpAsync(
            normalizedEmail,
            EmailOtpPurposes.Register,
            dto.OtpCode,
            cancellationToken);

        if (!otpResult.Succeeded || otpResult.MatchedEntity is null)
        {
            return BadRequest(new
            {
                status = "invalid_otp",
                message = otpResult.ErrorMessage ?? "Mã xác thực OTP không hợp lệ."
            });
        }

        // 3. Verify that the default 'Customer' role exists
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

        // 4. Create user entity with verified email
        var now = DateTime.UtcNow;
        var user = new ApplicationUser
        {
            UserName = normalizedEmail,
            Email = normalizedEmail,
            EmailConfirmed = true,
            FullName = dto.FullName.Trim(),
            Status = "ACTIVE",
            CreatedAt = now,
            UpdatedAt = now
        };

        // 5. Execute OTP consumption, user creation, and role assignment within an atomic EF Core transaction
        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            otpResult.MatchedEntity.ConsumedAt = now;
            await _context.SaveChangesAsync(cancellationToken);

            var createResult = await _userManager.CreateAsync(user, dto.Password);
            if (!createResult.Succeeded)
            {
                await transaction.RollbackAsync(cancellationToken);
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
                await transaction.RollbackAsync(cancellationToken);
                return BadRequest(new
                {
                    status = "role_assignment_failed",
                    message = "Không thể gán quyền cho người dùng.",
                    errors = roleResult.Errors.Select(e => e.Description)
                });
            }

            await transaction.CommitAsync(cancellationToken);

            _logger.LogInformation("User '{Email}' (Id: {UserId}) registered successfully with verified email OTP.",
                user.Email, user.Id);

            var response = new RegisterResponseDto
            {
                UserId = user.Id,
                FullName = user.FullName,
                Email = user.Email!,
                Role = defaultRole,
                Message = "Xác thực email và tạo tài khoản thành công!"
            };

            return StatusCode(StatusCodes.Status201Created, response);
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync(cancellationToken);
            _logger.LogError(ex, "Unexpected error occurred during registration for {Email}", dto.Email);
            return StatusCode(StatusCodes.Status500InternalServerError, new
            {
                status = "server_error",
                message = "Đã xảy ra lỗi máy chủ trong quá trình xử lý đăng ký. Vui lòng thử lại sau."
            });
        }
    }

    /// <summary>
    /// Initiates password recovery by sending a 6-digit OTP to an active account's email.
    /// Always returns a generic success message when email syntax is valid to prevent account enumeration.
    /// </summary>
    [HttpPost("forgot-password")]
    [ValidateAntiForgeryToken]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    public async Task<IActionResult> ForgotPassword(
        [FromBody] SendEmailOtpDto dto,
        CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return BadRequest(new
            {
                status = "validation_error",
                message = "Địa chỉ email không hợp lệ.",
                errors = ModelState.Values
                    .SelectMany(v => v.Errors)
                    .Select(e => e.ErrorMessage)
            });
        }

        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();
        var user = await _userManager.FindByEmailAsync(normalizedEmail);

        if (user is not null && string.Equals(user.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
        {
            var sendResult = await _emailOtpService.IssueAndSendOtpAsync(
                normalizedEmail,
                EmailOtpPurposes.PasswordReset,
                cancellationToken);

            if (sendResult.CooldownActive)
            {
                return StatusCode(StatusCodes.Status429TooManyRequests, new
                {
                    status = "cooldown",
                    retryAfterSeconds = sendResult.RetryAfterSeconds,
                    message = sendResult.ErrorMessage
                });
            }

            if (!sendResult.Succeeded)
            {
                return StatusCode(StatusCodes.Status502BadGateway, new
                {
                    status = "email_delivery_failed",
                    message = sendResult.ErrorMessage ?? "Không thể gửi email khôi phục lúc này."
                });
            }
        }

        return Ok(new
        {
            status = "otp_sent",
            message = $"Nếu email {normalizedEmail} tồn tại và đang hoạt động, mã xác thực 6 chữ số đã được gửi tới hộp thư của bạn (hiệu lực {EmailOtpService.OtpExpiryMinutes} phút).",
            expiresInSeconds = EmailOtpService.OtpExpiryMinutes * 60,
            cooldownSeconds = EmailOtpService.ResendCooldownSeconds
        });
    }

    /// <summary>
    /// Resets a user's password after verifying a valid 6-digit OTP, rotates SecurityStamp to revoke old sessions,
    /// and clears temporary failed-login lockout.
    /// </summary>
    [HttpPost("reset-password")]
    [ValidateAntiForgeryToken]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    public async Task<IActionResult> ResetPassword(
        [FromBody] ResetPasswordWithOtpDto dto,
        CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return BadRequest(new
            {
                status = "validation_error",
                message = "Thông tin đặt lại mật khẩu không hợp lệ.",
                errors = ModelState.Values
                    .SelectMany(v => v.Errors)
                    .Select(e => e.ErrorMessage)
            });
        }

        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();
        var otpResult = await _emailOtpService.VerifyOtpAsync(
            normalizedEmail,
            EmailOtpPurposes.PasswordReset,
            dto.OtpCode,
            cancellationToken);

        if (!otpResult.Succeeded || otpResult.MatchedEntity is null)
        {
            return BadRequest(new
            {
                status = "invalid_otp",
                message = otpResult.ErrorMessage ?? "Mã xác thực OTP không hợp lệ hoặc đã hết hạn."
            });
        }

        var user = await _userManager.FindByEmailAsync(normalizedEmail);
        if (user is null || !string.Equals(user.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
        {
            return BadRequest(new
            {
                status = "invalid_otp",
                message = "Không thể đặt lại mật khẩu cho tài khoản này."
            });
        }

        var now = DateTime.UtcNow;
        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var identityResetToken = await _userManager.GeneratePasswordResetTokenAsync(user);
            var resetResult = await _userManager.ResetPasswordAsync(user, identityResetToken, dto.NewPassword);
            if (!resetResult.Succeeded)
            {
                await transaction.RollbackAsync(cancellationToken);
                return BadRequest(new
                {
                    status = "validation_error",
                    message = "Mật khẩu mới không đáp ứng yêu cầu bảo mật.",
                    errors = resetResult.Errors.Select(e => e.Description)
                });
            }

            // Clear temporary lockout after successful verified reset
            await _userManager.SetLockoutEndDateAsync(user, null);
            await _userManager.ResetAccessFailedCountAsync(user);

            user.UpdatedAt = now;
            await _userManager.UpdateAsync(user);

            otpResult.MatchedEntity.ConsumedAt = now;
            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            _logger.LogInformation("Password reset completed via OTP for user '{Email}' (Id: {UserId}).", user.Email, user.Id);

            return Ok(new
            {
                status = "success",
                message = "Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ."
            });
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync(cancellationToken);
            _logger.LogError(ex, "Unexpected error resetting password for {Email}", normalizedEmail);
            return StatusCode(StatusCodes.Status500InternalServerError, new
            {
                status = "server_error",
                message = "Đã xảy ra lỗi máy chủ khi đặt lại mật khẩu. Vui lòng thử lại sau."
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
