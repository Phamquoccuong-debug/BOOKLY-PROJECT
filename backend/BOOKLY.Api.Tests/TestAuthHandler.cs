using System.Security.Claims;
using System.Text.Encodings.Web;
using BOOKLY.Api.Constants;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace BOOKLY.Api.Tests;

/// <summary>
/// Test authentication handler that simulates user identity and roles for testing Authorization policies.
/// Reads identity claims from HTTP request headers rather than cookies or database.
/// This handler strictly serves integration test authorization checks and is never used in production.
/// </summary>
public class TestAuthHandler : AuthenticationHandler<AuthenticationSchemeOptions>
{
    public const string AuthenticationScheme = "TestScheme";
    public const string RoleHeader = "X-Test-Role";
    public const string UserIdHeader = "X-Test-UserId";

    private static readonly HashSet<string> ValidRoles = new(StringComparer.OrdinalIgnoreCase)
    {
        AppRoles.Customer,
        AppRoles.Staff,
        AppRoles.Admin
    };

    public TestAuthHandler(
        IOptionsMonitor<AuthenticationSchemeOptions> options,
        ILoggerFactory logger,
        UrlEncoder encoder)
        : base(options, logger, encoder)
    {
    }

    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        // 1. If role header is omitted or empty, return NoResult (unauthenticated)
        if (!Request.Headers.TryGetValue(RoleHeader, out var roleValues) || string.IsNullOrWhiteSpace(roleValues))
        {
            return Task.FromResult(AuthenticateResult.NoResult());
        }

        var roleInput = roleValues.ToString().Trim();

        // 2. Validate role against valid AppRoles; invalid role must fail and cannot grant access
        if (!ValidRoles.Contains(roleInput))
        {
            return Task.FromResult(AuthenticateResult.Fail($"Invalid or unrecognized test role '{roleInput}'."));
        }

        // Standardize role name casing matching AppRoles
        var normalizedRole = roleInput.Equals(AppRoles.Admin, StringComparison.OrdinalIgnoreCase) ? AppRoles.Admin :
                             roleInput.Equals(AppRoles.Staff, StringComparison.OrdinalIgnoreCase) ? AppRoles.Staff :
                             AppRoles.Customer;

        // 3. Resolve UserId (default to "100" if omitted)
        var userId = "100";
        if (Request.Headers.TryGetValue(UserIdHeader, out var userIdValues) && !string.IsNullOrWhiteSpace(userIdValues))
        {
            userId = userIdValues.ToString().Trim();
        }

        // 4. Construct ClaimsPrincipal with mandatory claims
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, userId),
            new Claim(ClaimTypes.Name, $"TestUser_{normalizedRole}"),
            new Claim(ClaimTypes.Role, normalizedRole)
        };

        var identity = new ClaimsIdentity(claims, AuthenticationScheme);
        var principal = new ClaimsPrincipal(identity);
        var ticket = new AuthenticationTicket(principal, AuthenticationScheme);

        return Task.FromResult(AuthenticateResult.Success(ticket));
    }
}
