using BOOKLY.Api.DTOs.Common;
using BOOKLY.Api.DTOs.Orders;

namespace BOOKLY.Api.Services;

/// <summary>
/// Service contract for Order Domain operations including Checkout, Customer lifecycle,
/// Payment expiration, and Staff/Admin order fulfillment.
/// <para>
/// Security &amp; State Machine invariants:
/// <list type="bullet">
///   <item>Actor identifiers (<c>customerUserId</c>, <c>actorUserId</c>) MUST come from authenticated Claims in Controllers, never from request DTOs.</item>
///   <item>Inventory is reserved exactly once at checkout (<c>ORDER_RESERVE</c>), committed at <c>SHIPPING</c> (<c>ORDER_CONFIRM</c>), and released on cancellation/expiration before shipping (<c>ORDER_RELEASE</c>).</item>
///   <item>COD orders may be cancelled by Customer at <c>CONFIRMED</c> or <c>PROCESSING</c> (strictly before <c>SHIPPING</c>).</item>
///   <item>Paid VNPAY orders (<c>PaymentStatus = PAID</c>) CANNOT be self-cancelled by Customer.</item>
///   <item>Mock VNPAY <c>FAILED</c> keeps <c>OrderStatus = PENDING_PAYMENT</c> so Customer may retry until <c>ExpiresAt</c>.</item>
///   <item>Expired VNPAY orders transition to <c>OrderStatus = CANCELLED</c> + <c>PaymentStatus = EXPIRED</c> and release reserved stock.</item>
/// </list>
/// </para>
/// </summary>
public interface IOrderService
{
    /// <summary>
    /// Payment expiration window in minutes for VNPAY orders awaiting payment.
    /// </summary>
    public const int VnpayPaymentExpirationMinutes = 15;

    // ── Checkout ────────────────────────────────────────────────────────────

    /// <summary>
    /// [Requires Role: Customer]
    /// Creates an order from the authenticated customer's persistent shopping cart inside a single transaction,
    /// snapshots book prices/titles, loads shipping fee from system settings, reserves inventory once (<c>ORDER_RESERVE</c>),
    /// initializes payment records (COD -> <c>CONFIRMED</c>/<c>PENDING</c>; VNPAY -> <c>PENDING_PAYMENT</c>/<c>PENDING</c> with <c>ExpiresAt</c>),
    /// and clears the customer's cart.
    /// </summary>
    Task<OrderDetailDto> CheckoutAsync(
        int customerUserId,
        CheckoutRequestDto dto,
        CancellationToken cancellationToken = default);

    // ── Customer Reads ──────────────────────────────────────────────────────

    /// <summary>
    /// [Requires Role: Customer]
    /// Retrieves a paginated list of orders owned by the authenticated customer.
    /// </summary>
    Task<PagedResultDto<OrderSummaryDto>> GetMyOrdersAsync(
        int customerUserId,
        OrderQueryParams query,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// [Requires Role: Customer]
    /// Retrieves full details of a specific order owned by the authenticated customer.
    /// </summary>
    Task<OrderDetailDto> GetMyOrderDetailAsync(
        int customerUserId,
        long orderId,
        CancellationToken cancellationToken = default);

    // ── Customer Lifecycle ──────────────────────────────────────────────────

    /// <summary>
    /// [Requires Role: Customer]
    /// Cancels an order owned by the authenticated customer and releases reserved inventory (<c>ORDER_RELEASE</c>).
    /// Allowed for COD at <c>CONFIRMED</c> or <c>PROCESSING</c> (before <c>SHIPPING</c>),
    /// and for VNPAY only at <c>PENDING_PAYMENT</c>. Paid VNPAY orders cannot be self-cancelled by Customer.
    /// </summary>
    Task<OrderDetailDto> CancelOrderAsync(
        int customerUserId,
        long orderId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// [Requires Role: Customer – Sandbox/Mock Only]
    /// Processes a simulated VNPAY payment outcome for an order owned by the authenticated customer.
    /// <c>PAID</c> confirms the order (<c>CONFIRMED</c> + <c>PAID</c>) without reserving inventory a second time.
    /// <c>FAILED</c> records the failed transaction attempt while keeping <c>PENDING_PAYMENT</c> for retry until <c>ExpiresAt</c>.
    /// </summary>
    Task<OrderDetailDto> MockVnpayCallbackAsync(
        int customerUserId,
        long orderId,
        MockVnpayCallbackDto dto,
        CancellationToken cancellationToken = default);

    // ── Expiration ──────────────────────────────────────────────────────────

    /// <summary>
    /// [System / Hosted Service]
    /// Batch-expires all overdue <c>PENDING_PAYMENT</c> orders whose <c>ExpiresAt</c> has elapsed,
    /// transitioning them to <c>OrderStatus = CANCELLED</c> and <c>PaymentStatus = EXPIRED</c>
    /// while safely releasing reserved inventory (<c>ORDER_RELEASE</c>).
    /// Returns the number of orders transitioned to expired.
    /// </summary>
    Task<int> ExpirePendingOrdersAsync(CancellationToken cancellationToken = default);

    /// <summary>
    /// [System / Lazy Expiration Helper]
    /// Checks a single order and expires it atomically if it is still <c>PENDING_PAYMENT</c> past <c>ExpiresAt</c>,
    /// releasing reserved inventory (<c>ORDER_RELEASE</c>) without double-release.
    /// Returns <c>true</c> if the order was expired by this call; otherwise <c>false</c>.
    /// </summary>
    Task<bool> ExpireOrderIfNeededAsync(
        long orderId,
        CancellationToken cancellationToken = default);

    // ── Staff / Admin ───────────────────────────────────────────────────────

    /// <summary>
    /// [Requires Role: Staff or Admin]
    /// Retrieves a paginated and filterable list of all customer orders for back-office operations.
    /// </summary>
    Task<PagedResultDto<OrderSummaryDto>> GetOrdersAsync(
        AdminOrderQueryParams query,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// [Requires Role: Staff or Admin]
    /// Retrieves full details of any order by its identifier for back-office operations.
    /// </summary>
    Task<OrderDetailDto> GetOrderDetailAsync(
        long orderId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// [Requires Role: Staff or Admin]
    /// Transitions an order along the allowed fulfillment state machine:
    /// <c>CONFIRMED -&gt; PROCESSING</c>,
    /// <c>PROCESSING -&gt; SHIPPING</c> (commits inventory via <c>ORDER_CONFIRM</c>),
    /// <c>SHIPPING -&gt; COMPLETED</c> (marks COD payment <c>PAID</c>),
    /// or <c>CANCELLED</c> before <c>SHIPPING</c> (releases reservation via <c>ORDER_RELEASE</c> and flags <c>RequiresReview</c> if VNPAY was already <c>PAID</c>).
    /// </summary>
    Task<OrderDetailDto> UpdateOrderStatusAsync(
        long orderId,
        UpdateOrderStatusDto dto,
        int actorUserId,
        CancellationToken cancellationToken = default);
}
