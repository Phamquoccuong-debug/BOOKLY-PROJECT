namespace BOOKLY.Api.Entities;

public enum OrderStatus
{
    PendingPayment = 0,
    Confirmed = 1,
    Processing = 2,
    Shipping = 3,
    Completed = 4,
    Cancelled = 5
}

public enum PaymentStatus
{
    Pending = 0,
    Paid = 1,
    Failed = 2,
    Cancelled = 3,
    Expired = 4
}

public enum PaymentMethod
{
    Vnpay = 0,
    Cod = 1
}
