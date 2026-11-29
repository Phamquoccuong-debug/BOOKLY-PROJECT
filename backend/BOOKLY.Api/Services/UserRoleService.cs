using BOOKLY.Api.Constants;
using BOOKLY.Api.Data;
using BOOKLY.Api.Entities;
using Microsoft.AspNetCore.Identity;

namespace BOOKLY.Api.Services;

public class UserRoleService : IUserRoleService
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly RoleManager<ApplicationRole> _roleManager;
    private readonly ApplicationDbContext _context;
    private readonly ILogger<UserRoleService> _logger;

    public UserRoleService(
        UserManager<ApplicationUser> userManager,
        RoleManager<ApplicationRole> roleManager,
        ApplicationDbContext context,
        ILogger<UserRoleService> logger)
    {
        _userManager = userManager;
        _roleManager = roleManager;
        _context = context;
        _logger = logger;
    }

    public async Task<ChangeRoleResult> ChangeUserRoleAsync(
        int targetUserId,
        string newRole,
        int? currentExecutingUserId = null)
    {
        // 1. Prevent self-elevation or self-role modification
        if (currentExecutingUserId.HasValue && currentExecutingUserId.Value == targetUserId)
        {
            _logger.LogWarning("User {UserId} attempted to modify their own role.", targetUserId);
            return new ChangeRoleResult(false, "Không được phép tự thay đổi hoặc nâng cấp vai trò của chính mình.");
        }

        // 2. Validate that the target role is valid and exists in DB
        if (!await _roleManager.RoleExistsAsync(newRole))
        {
            _logger.LogWarning("Attempted to assign non-existent role '{Role}' to user {UserId}.", newRole, targetUserId);
            return new ChangeRoleResult(false, $"Vai trò '{newRole}' không tồn tại trong hệ thống.");
        }

        // 3. Find the target user
        var user = await _userManager.FindByIdAsync(targetUserId.ToString());
        if (user == null)
        {
            return new ChangeRoleResult(false, "Người dùng không tồn tại.");
        }

        // 4. Check if user already holds the target role
        var currentRoles = await _userManager.GetRolesAsync(user);
        if (currentRoles.Count == 1 && string.Equals(currentRoles[0], newRole, StringComparison.OrdinalIgnoreCase))
        {
            return new ChangeRoleResult(true, null, newRole, user.SecurityStamp);
        }

        // 5. Execute role change and SecurityStamp update within an atomic database transaction
        using var transaction = await _context.Database.BeginTransactionAsync();
        try
        {
            // Remove from current roles (enforcing 1-role constraint UX_UserRoles_UserId)
            if (currentRoles.Count > 0)
            {
                var removeResult = await _userManager.RemoveFromRolesAsync(user, currentRoles);
                if (!removeResult.Succeeded)
                {
                    await transaction.RollbackAsync();
                    var errors = string.Join(", ", removeResult.Errors.Select(e => e.Description));
                    _logger.LogError("Failed to remove existing roles for user {UserId}: {Errors}", targetUserId, errors);
                    return new ChangeRoleResult(false, $"Lỗi khi gỡ bỏ vai trò cũ: {errors}");
                }
            }

            // Add the new role
            var addResult = await _userManager.AddToRoleAsync(user, newRole);
            if (!addResult.Succeeded)
            {
                await transaction.RollbackAsync();
                var errors = string.Join(", ", addResult.Errors.Select(e => e.Description));
                _logger.LogError("Failed to add new role '{Role}' for user {UserId}: {Errors}", newRole, targetUserId, errors);
                return new ChangeRoleResult(false, $"Lỗi khi thêm vai trò mới: {errors}");
            }

            // CRITICAL: Always regenerate SecurityStamp so any existing Cookie ticket is immediately revoked!
            var stampResult = await _userManager.UpdateSecurityStampAsync(user);
            if (!stampResult.Succeeded)
            {
                await transaction.RollbackAsync();
                _logger.LogError("Failed to update SecurityStamp for user {UserId}.", targetUserId);
                return new ChangeRoleResult(false, "Lỗi khi cập nhật SecurityStamp để thu hồi phiên cũ.");
            }

            user.UpdatedAt = DateTime.UtcNow;
            await _userManager.UpdateAsync(user);

            await transaction.CommitAsync();

            _logger.LogInformation(
                "Successfully changed role for User {UserId} ({Email}) to '{NewRole}'. SecurityStamp regenerated to '{SecurityStamp}'.",
                user.Id, user.Email, newRole, user.SecurityStamp);

            return new ChangeRoleResult(true, null, newRole, user.SecurityStamp);
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync();
            _logger.LogError(ex, "Unexpected error changing role for User {UserId} to '{NewRole}'.", targetUserId, newRole);
            return new ChangeRoleResult(false, "Đã xảy ra lỗi máy chủ trong quá trình cập nhật vai trò.");
        }
    }

    public async Task<string?> GetUserRoleAsync(int userId)
    {
        var user = await _userManager.FindByIdAsync(userId.ToString());
        if (user == null) return null;

        var roles = await _userManager.GetRolesAsync(user);
        return roles.FirstOrDefault();
    }
}
