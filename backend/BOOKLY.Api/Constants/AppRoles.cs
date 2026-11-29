namespace BOOKLY.Api.Constants;

/// <summary>
/// Defines application role constants matching the roles seeded in BookstoreDB.
/// </summary>
public static class AppRoles
{
    public const string Customer = "Customer";
    public const string Staff = "Staff";
    public const string Admin = "Admin";
}

/// <summary>
/// Defines standard authorization policy names for BOOKLY API.
/// </summary>
public static class AppPolicies
{
    public const string RequireCustomer = "RequireCustomer";
    public const string RequireStaff = "RequireStaff";
    public const string RequireAdmin = "RequireAdmin";
    public const string RequireStaffOrAdmin = "RequireStaffOrAdmin";
}
