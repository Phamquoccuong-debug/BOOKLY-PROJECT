using System.Security.Claims;
using BOOKLY.Api.Constants;
using BOOKLY.Api.Data;
using BOOKLY.Api.DTOs.Common;
using BOOKLY.Api.DTOs.Users;
using BOOKLY.Api.Entities;
using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BOOKLY.Api.Controllers;

/// <summary>
/// Administrative endpoints for listing accounts, assigning roles (Customer, Staff, Admin),
/// and locking or reactivating user accounts with immediate SecurityStamp revocation.
/// </summary>
[ApiController]
[Route("api/admin/users")]
[Authorize(Policy = AppPolicies.RequireAdmin)]
public class AdminUsersController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly IUserRoleService _userRoleService;

    public AdminUsersController(
        ApplicationDbContext context,
        UserManager<ApplicationUser> userManager,
        IUserRoleService userRoleService)
    {
        _context = context;
        _userManager = userManager;
        _userRoleService = userRoleService;
    }

    /// <summary>
    /// Returns a paginated list of user accounts with optional search, role, and status filters.
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetUsers(
        [FromQuery] string? search,
        [FromQuery] string? role,
        [FromQuery] string? status,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 15,
        CancellationToken cancellationToken = default)
    {
        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 1, 50);

        var query = from u in _context.Users.AsNoTracking()
                    join ur in _context.UserRoles.AsNoTracking() on u.Id equals ur.UserId into urGroup
                    from ur in urGroup.DefaultIfEmpty()
                    join r in _context.Roles.AsNoTracking() on ur.RoleId equals r.Id into rGroup
                    from r in rGroup.DefaultIfEmpty()
                    select new
                    {
                        u.Id,
                        u.FullName,
                        Email = u.Email ?? string.Empty,
                        u.PhoneNumber,
                        Role = r != null && r.Name != null ? r.Name : AppRoles.Customer,
                        u.Status,
                        u.CreatedAt,
                        u.UpdatedAt
                    };

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(u =>
                u.FullName.Contains(term) ||
                u.Email.Contains(term) ||
                (u.PhoneNumber != null && u.PhoneNumber.Contains(term)));
        }

        if (!string.IsNullOrWhiteSpace(role))
        {
            var normalizedRole = role.Trim();
            query = query.Where(u => u.Role == normalizedRole);
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            var normalizedStatus = status.Trim().ToUpperInvariant();
            query = query.Where(u => u.Status == normalizedStatus);
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderByDescending(u => u.CreatedAt)
            .ThenByDescending(u => u.Id)
            .Skip((safePage - 1) * safePageSize)
            .Take(safePageSize)
            .Select(u => new AdminUserItemDto
            {
                Id = u.Id,
                FullName = u.FullName,
                Email = u.Email,
                PhoneNumber = u.PhoneNumber,
                Role = u.Role,
                Status = u.Status,
                OrderCount = _context.Orders.Count(o => o.UserId == u.Id),
                CreatedAt = u.CreatedAt,
                UpdatedAt = u.UpdatedAt
            })
            .ToListAsync(cancellationToken);

        return Ok(new PagedResultDto<AdminUserItemDto>
        {
            Items = items,
            TotalCount = totalCount,
            Page = safePage,
            PageSize = safePageSize,
            TotalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)safePageSize)
        });
    }

    /// <summary>
    /// Updates a user's primary role atomically and rotates SecurityStamp to revoke old sessions.
    /// Administrators cannot modify their own role.
    /// </summary>
    [HttpPut("{id:int}/role")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> UpdateUserRole(
        int id,
        [FromBody] UpdateUserRoleRequestDto dto)
    {
        var canonicalRole = NormalizeRole(dto.Role);
        if (canonicalRole is null)
        {
            return BadRequest(new
            {
                message = "Vai trò không hợp lệ. Chỉ chấp nhận: Customer, Staff, Admin."
            });
        }

        var currentUserId = GetCurrentUserId();
        var result = await _userRoleService.ChangeUserRoleAsync(id, canonicalRole, currentUserId);
        if (!result.Succeeded)
        {
            return BadRequest(new { message = result.ErrorMessage ?? "Không thể cập nhật vai trò người dùng." });
        }

        return Ok(new
        {
            userId = id,
            role = result.NewRole ?? canonicalRole,
            message = $"Đã cập nhật vai trò người dùng thành {result.NewRole ?? canonicalRole}."
        });
    }

    /// <summary>
    /// Updates a user's account status (ACTIVE or LOCKED). Locking immediately rotates SecurityStamp.
    /// Administrators cannot lock their own account.
    /// </summary>
    [HttpPatch("{id:int}/status")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> UpdateUserStatus(
        int id,
        [FromBody] UpdateUserStatusRequestDto dto)
    {
        var normalizedStatus = dto.Status?.Trim().ToUpperInvariant();
        if (normalizedStatus is not ("ACTIVE" or "LOCKED"))
        {
            return BadRequest(new
            {
                message = "Trạng thái không hợp lệ. Chỉ chấp nhận ACTIVE hoặc LOCKED."
            });
        }

        var currentUserId = GetCurrentUserId();
        if (currentUserId.HasValue && currentUserId.Value == id)
        {
            return BadRequest(new
            {
                message = "Không thể tự khóa hoặc thay đổi trạng thái tài khoản của chính mình."
            });
        }

        var user = await _userManager.FindByIdAsync(id.ToString());
        if (user is null)
        {
            return NotFound(new { message = $"Không tìm thấy người dùng với ID {id}." });
        }

        user.Status = normalizedStatus;
        user.UpdatedAt = DateTime.UtcNow;

        var updateResult = await _userManager.UpdateAsync(user);
        if (!updateResult.Succeeded)
        {
            return BadRequest(new
            {
                message = string.Join("; ", updateResult.Errors.Select(e => e.Description))
            });
        }

        if (normalizedStatus == "LOCKED")
        {
            await _userManager.UpdateSecurityStampAsync(user);
        }

        return Ok(new
        {
            userId = user.Id,
            status = user.Status,
            message = user.Status == "LOCKED"
                ? $"Đã khóa tài khoản {user.Email} và thu hồi phiên đăng nhập."
                : $"Đã mở khóa tài khoản {user.Email}."
        });
    }

    public static string? NormalizeRole(string? rawRole)
    {
        if (string.IsNullOrWhiteSpace(rawRole)) return null;
        return rawRole.Trim().ToLowerInvariant() switch
        {
            "customer" => AppRoles.Customer,
            "staff" => AppRoles.Staff,
            "admin" => AppRoles.Admin,
            _ => null
        };
    }

    private int? GetCurrentUserId()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(raw, out var id) ? id : null;
    }
}
