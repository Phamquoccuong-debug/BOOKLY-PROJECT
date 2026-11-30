namespace BOOKLY.Api.Services;

/// <summary>
/// Thrown when a category cannot be found or is inactive for public access.
/// Mapped to HTTP 404 Not Found by controllers.
/// </summary>
public class CategoryNotFoundException : Exception
{
    public CategoryNotFoundException(string message) : base(message)
    {
    }
}

/// <summary>
/// Thrown when category input data fails business validation rules.
/// Mapped to HTTP 400 Bad Request by controllers.
/// </summary>
public class CategoryValidationException : Exception
{
    public CategoryValidationException(string message) : base(message)
    {
    }
}

/// <summary>
/// Thrown when a category slug already exists in the database.
/// Mapped to HTTP 409 Conflict by controllers.
/// </summary>
public class CategoryConflictException : Exception
{
    public CategoryConflictException(string message) : base(message)
    {
    }
}
