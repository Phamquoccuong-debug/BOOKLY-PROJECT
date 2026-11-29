#if DEBUG
using System.Security.Claims;
using BOOKLY.Api.Constants;
using BOOKLY.Api.Entities;
using BOOKLY.Api.Infrastructure;
using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace BOOKLY.Api.Controllers;

/// <summary>
/// Development-only test controller for verifying Authorization policies and Role enforcement.
/// This controller is strictly compiled out (#if DEBUG) in Release builds, AND removed from MVC
/// application model conventions at runtime whenever not running in Development environment.
/// </summary>
[ApiController]
[Route("api/test-auth")]
[DevelopmentOnly]
public class TestAuthController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly IUserRoleService _userRoleService;

    public TestAuthController(
        UserManager<ApplicationUser> userManager,
        IUserRoleService userRoleService)
    {
        _userManager = userManager;
        _userRoleService = userRoleService;
    }

    [HttpGet("authenticated")]
    [Authorize]
    public IActionResult CheckAuthenticated()
    {
        return Ok(new
        {
            status = "success",
            message = "Access granted to authenticated user.",
            userId = User.FindFirstValue(ClaimTypes.NameIdentifier),
            email = User.FindFirstValue(ClaimTypes.Email),
            role = User.FindFirstValue(ClaimTypes.Role)
        });
    }

    [HttpGet("customer-only")]
    [Authorize(Policy = AppPolicies.RequireCustomer)]
    public IActionResult CheckCustomerOnly()
    {
        return Ok(new
        {
            status = "success",
            message = "Access granted to Customer.",
            role = User.FindFirstValue(ClaimTypes.Role)
        });
    }

    [HttpGet("staff-only")]
    [Authorize(Policy = AppPolicies.RequireStaff)]
    public IActionResult CheckStaffOnly()
    {
        return Ok(new
        {
            status = "success",
            message = "Access granted to Staff.",
            role = User.FindFirstValue(ClaimTypes.Role)
        });
    }

    [HttpGet("admin-only")]
    [Authorize(Policy = AppPolicies.RequireAdmin)]
    public IActionResult CheckAdminOnly()
    {
        return Ok(new
        {
            status = "success",
            message = "Access granted to Admin.",
            role = User.FindFirstValue(ClaimTypes.Role)
        });
    }

    [HttpGet("staff-or-admin")]
    [Authorize(Policy = AppPolicies.RequireStaffOrAdmin)]
    public IActionResult CheckStaffOrAdmin()
    {
        return Ok(new
        {
            status = "success",
            message = "Access granted to Staff or Admin.",
            role = User.FindFirstValue(ClaimTypes.Role)
        });
    }

    public record SetupUsersRequest(string AdminPassword, string StaffPassword, string CustomerPassword);

    /// <summary>
    /// Prepares test accounts in Development without creating any new Admin account.
    /// Resets password for existing Admin (Id 8), and ensures a dedicated test Staff and Customer exist.
    /// </summary>
    [HttpPost("setup-test-accounts")]
    public async Task<IActionResult> SetupTestAccounts([FromBody] SetupUsersRequest req)
    {
        // 1. Existing Admin (Id 8)
        var admin = await _userManager.FindByEmailAsync("adminuser@example.com");
        if (admin != null)
        {
            var token = await _userManager.GeneratePasswordResetTokenAsync(admin);
            await _userManager.ResetPasswordAsync(admin, token, req.AdminPassword);
            admin.Status = "ACTIVE";
            await _userManager.UpdateAsync(admin);
        }

        // 2. Staff user (staff.test@bookly-auth.test)
        const string staffEmail = "staff.test@bookly-auth.test";
        var staff = await _userManager.FindByEmailAsync(staffEmail);
        if (staff == null)
        {
            staff = new ApplicationUser
            {
                UserName = staffEmail,
                Email = staffEmail,
                FullName = "Staff Tester",
                Status = "ACTIVE",
                EmailConfirmed = true
            };
            await _userManager.CreateAsync(staff, req.StaffPassword);
            await _userManager.AddToRoleAsync(staff, AppRoles.Staff);
        }
        else
        {
            var token = await _userManager.GeneratePasswordResetTokenAsync(staff);
            await _userManager.ResetPasswordAsync(staff, token, req.StaffPassword);
            staff.Status = "ACTIVE";
            await _userManager.UpdateAsync(staff);
            var currentRoles = await _userManager.GetRolesAsync(staff);
            if (!currentRoles.Contains(AppRoles.Staff))
            {
                await _userManager.RemoveFromRolesAsync(staff, currentRoles);
                await _userManager.AddToRoleAsync(staff, AppRoles.Staff);
            }
        }

        // 3. Customer user (customer.test@bookly-auth.test)
        const string customerEmail = "customer.test@bookly-auth.test";
        var customer = await _userManager.FindByEmailAsync(customerEmail);
        if (customer == null)
        {
            customer = new ApplicationUser
            {
                UserName = customerEmail,
                Email = customerEmail,
                FullName = "Customer Tester",
                Status = "ACTIVE",
                EmailConfirmed = true
            };
            await _userManager.CreateAsync(customer, req.CustomerPassword);
            await _userManager.AddToRoleAsync(customer, AppRoles.Customer);
        }
        else
        {
            var token = await _userManager.GeneratePasswordResetTokenAsync(customer);
            await _userManager.ResetPasswordAsync(customer, token, req.CustomerPassword);
            customer.Status = "ACTIVE";
            await _userManager.UpdateAsync(customer);
        }

        return Ok(new
        {
            message = "Test accounts configured successfully.",
            adminEmail = admin?.Email,
            staffEmail,
            customerEmail
        });
    }

    public record SetStatusRequest(string Email, string Status);

    [HttpPost("set-user-status")]
    public async Task<IActionResult> SetUserStatus([FromBody] SetStatusRequest req)
    {
        var user = await _userManager.FindByEmailAsync(req.Email);
        if (user == null) return NotFound("User not found");

        user.Status = req.Status;
        await _userManager.UpdateAsync(user);

        return Ok(new { message = $"Status for {req.Email} set to {req.Status}" });
    }

    public record ChangeRoleRequest(string Email, string NewRole, int? CurrentExecutingUserId = null);

    [HttpPost("change-user-role")]
    public async Task<IActionResult> ChangeUserRole([FromBody] ChangeRoleRequest req)
    {
        var user = await _userManager.FindByEmailAsync(req.Email);
        if (user == null) return NotFound("User not found");

        var result = await _userRoleService.ChangeUserRoleAsync(user.Id, req.NewRole, req.CurrentExecutingUserId);
        if (!result.Succeeded)
        {
            return BadRequest(new { message = result.ErrorMessage });
        }

        return Ok(new
        {
            message = $"User {req.Email} role changed to {result.NewRole}.",
            newRole = result.NewRole,
            securityStampUpdated = true,
            newSecurityStamp = result.NewSecurityStamp
        });
    }

    /// <summary>
    /// Issues an authentication cookie that deliberately OMITS the SecurityStamp claim,
    /// used to verify the hardened OnValidatePrincipal missing-stamp rejection logic.
    /// </summary>
    [HttpPost("issue-cookie-without-stamp")]
    public async Task<IActionResult> IssueCookieWithoutStamp([FromBody] SetStatusRequest req)
    {
        var user = await _userManager.FindByEmailAsync(req.Email);
        if (user == null) return NotFound("User not found");

        var identity = new ClaimsIdentity(IdentityConstants.ApplicationScheme);
        identity.AddClaim(new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()));
        identity.AddClaim(new Claim(ClaimTypes.Name, user.UserName ?? user.Email ?? "user"));
        identity.AddClaim(new Claim(ClaimTypes.Email, user.Email ?? ""));
        identity.AddClaim(new Claim(ClaimTypes.Role, AppRoles.Customer));
        // Deliberately omit SecurityStamp claim!

        var principal = new ClaimsPrincipal(identity);
        await HttpContext.SignInAsync(IdentityConstants.ApplicationScheme, principal);

        return Ok(new { message = "Issued cookie without SecurityStamp claim for testing." });
    }
}
#endif
