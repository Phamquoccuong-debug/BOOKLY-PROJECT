namespace BOOKLY.Api.Services;

/// <summary>
/// Thrown when an inventory record or its associated book cannot be found.
/// Mapped to HTTP 404 Not Found by controllers.
/// </summary>
public class InventoryNotFoundException : Exception
{
    public InventoryNotFoundException(string message) : base(message)
    {
    }
}

/// <summary>
/// Thrown when inventory input fails business validation rules
/// (e.g., negative quantity, adjustment below reserved stock, or zero delta).
/// Mapped to HTTP 400 Bad Request by controllers.
/// </summary>
public class InventoryValidationException : Exception
{
    public InventoryValidationException(string message) : base(message)
    {
    }
}

/// <summary>
/// Thrown when an atomic inventory update detects a concurrent modification conflict.
/// Mapped to HTTP 409 Conflict by controllers.
/// </summary>
public class InventoryConflictException : Exception
{
    public InventoryConflictException(string message) : base(message)
    {
    }
}
