using Microsoft.AspNetCore.Mvc.ApplicationModels;

namespace BOOKLY.Api.Infrastructure;

/// <summary>
/// Attribute marking controllers or actions that must strictly be available only in the Development environment.
/// </summary>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method, Inherited = false, AllowMultiple = false)]
public sealed class DevelopmentOnlyAttribute : Attribute
{
}

/// <summary>
/// Application model convention that completely removes Development-only controllers from the MVC routing table
/// whenever the application runs outside the Development environment (e.g. Staging, Production).
/// </summary>
public sealed class DevelopmentOnlyControllerConvention : IApplicationModelConvention
{
    private readonly bool _isDevelopment;

    public DevelopmentOnlyControllerConvention(bool isDevelopment)
    {
        _isDevelopment = isDevelopment;
    }

    public void Apply(ApplicationModel application)
    {
        if (_isDevelopment)
        {
            return;
        }

        // When not in Development, remove all controllers marked with [DevelopmentOnly]
        // or named Test*Controller from the application model completely.
        var controllersToRemove = application.Controllers
            .Where(c => c.Attributes.OfType<DevelopmentOnlyAttribute>().Any() ||
                        c.ControllerType.Name.StartsWith("Test", StringComparison.OrdinalIgnoreCase))
            .ToList();

        foreach (var controller in controllersToRemove)
        {
            application.Controllers.Remove(controller);
        }
    }
}
