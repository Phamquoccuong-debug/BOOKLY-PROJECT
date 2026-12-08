namespace BOOKLY.Api.Services;

/// <summary>
/// Thrown when order checkout, query, status, or mock payment input fails business validation rules
/// (e.g. empty cart, invalid recipient data, inactive book/category, invalid parameter).
/// Mapped by controllers to HTTP 400 Bad Request (<c>status = "validation_error"</c>).
/// </summary>
public class OrderValidationException : Exception
{
    public OrderValidationException(string message) : base(message)
    {
    }
}

/// <summary>
/// Thrown when a requested order or payment transaction cannot be found.
/// Mapped by controllers to HTTP 404 Not Found (<c>status = "not_found"</c>).
/// </summary>
public class OrderNotFoundException : Exception
{
    public OrderNotFoundException(string message) : base(message)
    {
    }
}

/// <summary>
/// Thrown when an order operation conflicts with current inventory or state-machine rules
/// (e.g. insufficient available stock, illegal status transition, expired VNPAY payment window,
/// duplicate/concurrent checkout or status update conflict).
/// Mapped by controllers to HTTP 409 Conflict (<c>status = "order_conflict"</c>).
/// </summary>
public class OrderConflictException : Exception
{
    public OrderConflictException(string message) : base(message)
    {
    }
}

/// <summary>
/// Thrown when an authenticated actor is not permitted to perform the requested order operation
/// (e.g. customer attempting to access or mutate another customer's order, or customer attempting
/// to self-cancel a paid VNPAY order reserved for Staff/Admin review).
/// Mapped by controllers to HTTP 403 Forbidden (<c>status = "forbidden"</c>).
/// </summary>
public class OrderForbiddenException : Exception
{
    public OrderForbiddenException(string message) : base(message)
    {
    }
}
