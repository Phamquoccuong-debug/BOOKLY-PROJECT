namespace BOOKLY.Api.Services;

/// <summary>
/// Thrown when a requested book or cart item cannot be found.
/// Mapped to HTTP 404 Not Found.
/// </summary>
public class CartNotFoundException : Exception
{
    public CartNotFoundException(string message) : base(message)
    {
    }
}

/// <summary>
/// Thrown when cart input or book availability fails business validation rules.
/// Mapped to HTTP 400 Bad Request.
/// </summary>
public class CartValidationException : Exception
{
    public CartValidationException(string message) : base(message)
    {
    }
}

/// <summary>
/// Thrown when requested cart quantity exceeds AvailableStock or a concurrent cart conflict occurs.
/// Mapped to HTTP 409 Conflict.
/// </summary>
public class CartConflictException : Exception
{
    public CartConflictException(string message) : base(message)
    {
    }
}
