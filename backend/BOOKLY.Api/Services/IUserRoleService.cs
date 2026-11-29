namespace BOOKLY.Api.Services;

public record ChangeRoleResult(
    bool Succeeded,
    string? ErrorMessage = null,
    string? NewRole = null,
    string? NewSecurityStamp = null
);

/// <summary>
/// Service responsible for managing user roles and guaranteeing atomic SecurityStamp updates
/// upon every role change to immediately revoke stale session tickets.
/// </summary>
public interface IUserRoleService
{
    /// <summary>
    /// Changes the role of a user atomically. Ensures that the user's SecurityStamp is regenerated
    /// within the same database transaction, invalidating any existing authentication tickets.
    /// Prevents users from elevating or altering their own roles.
    /// </summary>
    /// <param name="targetUserId">The ID of the user whose role is being changed.</param>
    /// <param name="newRole">The new role name (Customer, Staff, or Admin).</param>
    /// <param name="currentExecutingUserId">The ID of the admin/staff performing the change, or null if system-invoked.</param>
    Task<ChangeRoleResult> ChangeUserRoleAsync(int targetUserId, string newRole, int? currentExecutingUserId = null);

    /// <summary>
    /// Gets the current primary role of the specified user.
    /// </summary>
    Task<string?> GetUserRoleAsync(int userId);
}
