namespace BOOKLY.Api.Services;

/// <summary>
/// Thrown when a book cannot be found or is hidden for public access.
/// Mapped to HTTP 404 Not Found by controllers.
/// </summary>
public class BookNotFoundException : Exception
{
    public BookNotFoundException(string message) : base(message)
    {
    }
}

/// <summary>
/// Thrown when book input data fails business validation rules.
/// Mapped to HTTP 400 Bad Request by controllers.
/// </summary>
public class BookValidationException : Exception
{
    public BookValidationException(string message) : base(message)
    {
    }
}

/// <summary>
/// Thrown when a book ISBN already exists in the database.
/// Mapped to HTTP 409 Conflict by controllers.
/// </summary>
public class BookConflictException : Exception
{
    public BookConflictException(string message) : base(message)
    {
    }
}
