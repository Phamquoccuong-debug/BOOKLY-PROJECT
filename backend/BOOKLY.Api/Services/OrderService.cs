using System.Data;
using System.Globalization;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using BOOKLY.Api.Data;
using BOOKLY.Api.DTOs.Common;
using BOOKLY.Api.DTOs.Orders;
using BOOKLY.Api.Entities;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace BOOKLY.Api.Services;

/// <summary>
/// Full service implementation for Order Domain operations:
/// atomic Checkout, Customer order reads/cancellation/Mock VNPAY callback,
/// batch and lazy payment expiration, and Staff/Admin fulfillment state machine.
/// <para>
/// Global lock ordering invariant (cycle-free DAG across all services):
/// Carts -&gt; CartItems -&gt; Orders -&gt; Payments -&gt; PaymentTransactions -&gt; Inventory (BookId ASC) -&gt; InventoryLogs.
/// </para>
/// </summary>
public partial class OrderService : IOrderService
{
    private const string StatusActive = "ACTIVE";
    private const string ReasonOrderReserve = "ORDER_RESERVE";
    private const string ReasonOrderConfirm = "ORDER_CONFIRM";
    private const string ReasonOrderRelease = "ORDER_RELEASE";
    private const string GatewayVnpay = "VNPAY";
    private const string OrderCodeUniqueConstraint = "UQ_Orders_OrderCode";
    private const string TxnRefUniqueConstraint = "UQ_PaymentTransactions_TxnRef";
    private const int ExpirationBatchSize = 100;

    private readonly ApplicationDbContext _context;
    private readonly ISettingsService _settingsService;

    public OrderService(
        ApplicationDbContext context,
        ISettingsService settingsService)
    {
        _context = context;
        _settingsService = settingsService;
    }

    // ── Checkout ────────────────────────────────────────────────────────────

    public async Task<OrderDetailDto> CheckoutAsync(
        int customerUserId,
        CheckoutRequestDto dto,
        CancellationToken cancellationToken = default)
    {
        if (customerUserId <= 0)
            throw new OrderValidationException("Không xác định được người dùng hợp lệ.");

        if (dto == null)
            throw new OrderValidationException("Dữ liệu đặt hàng không được để trống.");

        var receiverName = ValidateRequiredText(dto.ReceiverName, "Tên người nhận", 150);
        var receiverPhone = ValidateReceiverPhone(dto.ReceiverPhone);
        var province = ValidateRequiredText(dto.Province, "Tỉnh/Thành phố", 100);
        var district = ValidateRequiredText(dto.District, "Quận/Huyện", 100);
        var ward = ValidateRequiredText(dto.Ward, "Phường/Xã", 100);
        var addressLine = ValidateRequiredText(dto.AddressLine, "Địa chỉ chi tiết", 255);
        var paymentMethod = ParseCheckoutPaymentMethod(dto.PaymentMethod);

        // Fetch shipping fee from SystemSettings BEFORE opening the write transaction; never hardcode or fallback.
        var shippingFeeDto = await _settingsService.GetShippingFeeAsync(cancellationToken);
        var shippingFee = shippingFeeDto.ShippingFee;
        if (shippingFee < 0)
        {
            throw new SettingsConfigurationException(
                "Giá trị cấu hình phí vận chuyển (SHIPPING_FEE) trong hệ thống không hợp lệ.");
        }

        var now = DateTime.UtcNow;
        Order order;
        Payment payment;
        PaymentTransaction? initialTransaction = null;

        await using (var transaction = await _context.Database.BeginTransactionAsync(
            IsolationLevel.ReadCommitted,
            cancellationToken))
        {
            try
            {
                // Step 1: Acquire X-lock on the customer's Cart row FIRST (matches CartService parent-first lock order).
                var lockedCartRows = await _context.Carts
                    .Where(c => c.UserId == customerUserId)
                    .ExecuteUpdateAsync(setters => setters
                        .SetProperty(c => c.UpdatedAt, now), cancellationToken);

                if (lockedCartRows == 0)
                {
                    throw new OrderValidationException("Giỏ hàng của bạn đang trống.");
                }

                // Step 2: Resolve CartId under the active Cart X-lock.
                var cartId = await _context.Carts
                    .AsNoTracking()
                    .Where(c => c.UserId == customerUserId)
                    .Select(c => (long?)c.Id)
                    .FirstOrDefaultAsync(cancellationToken);

                if (!cartId.HasValue)
                {
                    throw new OrderValidationException("Giỏ hàng của bạn đang trống.");
                }

                // Step 3: Load CartItems with live Book, Category, and Inventory data AFTER locking Cart.
                var cartItems = await _context.CartItems
                    .AsNoTracking()
                    .Where(ci => ci.CartId == cartId.Value)
                    .Select(ci => new
                    {
                        ci.BookId,
                        ci.Quantity,
                        BookTitle = ci.Book.Title,
                        UnitPrice = ci.Book.Price,
                        BookStatus = ci.Book.Status,
                        CategoryIsActive = ci.Book.Category.IsActive,
                        HasInventory = ci.Book.Inventory != null,
                        QuantityOnHand = ci.Book.Inventory != null ? ci.Book.Inventory.QuantityOnHand : 0,
                        QuantityReserved = ci.Book.Inventory != null ? ci.Book.Inventory.QuantityReserved : 0
                    })
                    .ToListAsync(cancellationToken);

                if (cartItems.Count == 0)
                {
                    throw new OrderValidationException("Giỏ hàng của bạn đang trống.");
                }

                var selectedIds = CartSelection.Validate(dto.SelectedBookIds, cartItems.Select(item => item.BookId));
                if (selectedIds is not null) cartItems = cartItems.Where(item => selectedIds.Contains(item.BookId)).ToList();

                // Step 4: Sort ascending by BookId to ensure deterministic Inventory lock order across concurrent checkouts.
                var orderedCartItems = cartItems
                    .OrderBy(item => item.BookId)
                    .ToList();

                // Step 5: Validate catalog eligibility, quantity bounds, live stock, and compute totals with checked arithmetic.
                long subtotal = 0;
                var preparedItems = new List<PreparedOrderItem>(orderedCartItems.Count);

                foreach (var item in orderedCartItems)
                {
                    if (item.Quantity < 1 || item.Quantity > ICartService.MaxQuantityPerCartItem)
                    {
                        throw new OrderValidationException(
                            $"Số lượng sách \"{item.BookTitle}\" không hợp lệ (phải từ 1 đến {ICartService.MaxQuantityPerCartItem}).");
                    }

                    if (!string.Equals(item.BookStatus, StatusActive, StringComparison.Ordinal) || !item.CategoryIsActive)
                    {
                        throw new OrderValidationException(
                            $"Sách \"{item.BookTitle}\" hiện không còn khả dụng để đặt hàng.");
                    }

                    if (item.UnitPrice < 0)
                    {
                        throw new OrderValidationException(
                            $"Giá bán của sách \"{item.BookTitle}\" không hợp lệ.");
                    }

                    if (!item.HasInventory)
                    {
                        throw new OrderValidationException(
                            $"Không tìm thấy dữ liệu tồn kho cho sách \"{item.BookTitle}\".");
                    }

                    var availableStock = item.QuantityOnHand > item.QuantityReserved
                        ? item.QuantityOnHand - item.QuantityReserved
                        : 0;

                    if (availableStock < item.Quantity)
                    {
                        throw new OrderConflictException(
                            $"Sách \"{item.BookTitle}\" không đủ tồn kho khả dụng (còn {availableStock}, yêu cầu {item.Quantity}).");
                    }

                    long lineTotal;
                    try
                    {
                        lineTotal = checked(item.UnitPrice * item.Quantity);
                        subtotal = checked(subtotal + lineTotal);
                    }
                    catch (OverflowException)
                    {
                        throw new OrderValidationException("Giá trị đơn hàng vượt quá giới hạn tính toán cho phép.");
                    }

                    preparedItems.Add(new PreparedOrderItem(
                        item.BookId,
                        item.BookTitle,
                        item.UnitPrice,
                        item.Quantity,
                        lineTotal));
                }

                int? promotionId = null;
                long discountAmount = 0L;
                if (!string.IsNullOrWhiteSpace(dto.PromotionCode))
                {
                    var code = PromotionRules.NormalizeCode(dto.PromotionCode);
                    var promotion = await _context.Promotions.AsNoTracking().SingleOrDefaultAsync(p => p.Code == code, cancellationToken);
                    discountAmount = PromotionRules.Calculate(promotion, subtotal, now);
                    // Atomically claim one use while the checkout transaction is open.
                    var claimed = await _context.Promotions.Where(p => p.Id == promotion!.Id && p.Code == code &&
                        p.IsActive && p.StartAt <= now && p.EndAt > now &&
                        p.DiscountType == promotion.DiscountType && p.DiscountValue == promotion.DiscountValue &&
                        p.MinOrderAmount == promotion.MinOrderAmount && p.UsedCount < int.MaxValue &&
                        (!p.UsageLimit.HasValue || p.UsedCount < p.UsageLimit.Value))
                        .ExecuteUpdateAsync(s => s.SetProperty(p => p.UsedCount, p => p.UsedCount + 1), cancellationToken);
                    if (claimed == 0) throw new OrderConflictException("Ưu đãi vừa thay đổi hoặc hết lượt dùng, vui lòng kiểm tra lại.");
                    promotionId = promotion!.Id;
                }
                long totalAmount;
                try
                {
                    totalAmount = checked(subtotal + shippingFee - discountAmount);
                }
                catch (OverflowException)
                {
                    throw new OrderValidationException("Tổng giá trị đơn hàng vượt quá giới hạn tính toán cho phép.");
                }

                if (totalAmount < 0)
                {
                    throw new OrderValidationException("Tổng giá trị đơn hàng không hợp lệ.");
                }

                // Step 6: Create Order, OrderItems, Payment, and initial PaymentTransaction (if VNPAY).
                var isVnpay = paymentMethod == PaymentMethod.Vnpay;
                var expiresAt = isVnpay
                    ? now.AddMinutes(IOrderService.VnpayPaymentExpirationMinutes)
                    : (DateTime?)null;

                order = new Order
                {
                    OrderCode = GenerateOrderCode(now),
                    UserId = customerUserId,
                    PromotionId = promotionId,
                    ReceiverName = receiverName,
                    ReceiverPhone = receiverPhone,
                    Province = province,
                    District = district,
                    Ward = ward,
                    AddressLine = addressLine,
                    Subtotal = subtotal,
                    ShippingFee = shippingFee,
                    DiscountAmount = discountAmount,
                    TotalAmount = totalAmount,
                    OrderStatus = isVnpay ? OrderStatus.PendingPayment : OrderStatus.Confirmed,
                    PaymentStatus = PaymentStatus.Pending,
                    ExpiresAt = expiresAt,
                    PaidAt = null,
                    CreatedAt = now,
                    UpdatedAt = now
                };

                foreach (var item in preparedItems)
                {
                    order.OrderItems.Add(new OrderItem
                    {
                        BookId = item.BookId,
                        BookTitleSnapshot = item.BookTitleSnapshot,
                        UnitPrice = item.UnitPrice,
                        Quantity = item.Quantity,
                        LineTotal = item.LineTotal
                    });
                }

                payment = new Payment
                {
                    Method = paymentMethod,
                    Amount = totalAmount,
                    Status = PaymentStatus.Pending,
                    RequiresReview = false,
                    PaidAt = null,
                    CreatedAt = now,
                    UpdatedAt = now
                };

                if (isVnpay)
                {
                    initialTransaction = new PaymentTransaction
                    {
                        TxnRef = GenerateTxnRef(now),
                        Gateway = GatewayVnpay,
                        Amount = totalAmount,
                        Status = PaymentStatus.Pending,
                        ExpiredAt = expiresAt,
                        CreatedAt = now
                    };
                    payment.Transactions.Add(initialTransaction);
                }

                order.Payment = payment;
                _context.Orders.Add(order);

                try
                {
                    await _context.SaveChangesAsync(cancellationToken);
                }
                catch (DbUpdateException ex) when (
                    IsUniqueConstraintViolation(ex, OrderCodeUniqueConstraint) ||
                    IsUniqueConstraintViolation(ex, TxnRefUniqueConstraint))
                {
                    throw new OrderConflictException(
                        "Không thể khởi tạo mã đơn hàng hoặc mã giao dịch duy nhất. Vui lòng thử lại.");
                }

                // Step 7: Reserve Inventory atomically in BookId ASC order and record ORDER_RESERVE logs.
                foreach (var item in preparedItems)
                {
                    var reservedRows = await _context.Inventory
                        .Where(i =>
                            i.BookId == item.BookId &&
                            i.QuantityReserved <= int.MaxValue - item.Quantity &&
                            i.QuantityOnHand - i.QuantityReserved >= item.Quantity)
                        .ExecuteUpdateAsync(setters => setters
                            .SetProperty(i => i.QuantityReserved, i => i.QuantityReserved + item.Quantity)
                            .SetProperty(i => i.UpdatedAt, now), cancellationToken);

                    if (reservedRows == 0)
                    {
                        throw new OrderConflictException(
                            $"Sách \"{item.BookTitleSnapshot}\" không đủ tồn kho khả dụng để giữ hàng. Vui lòng kiểm tra lại giỏ hàng.");
                    }

                    _context.InventoryLogs.Add(new InventoryLog
                    {
                        BookId = item.BookId,
                        ChangeQty = 0,
                        QuantityOnHandChange = 0,
                        QuantityReservedChange = item.Quantity,
                        Reason = ReasonOrderReserve,
                        OrderId = order.Id,
                        CreatedBy = customerUserId,
                        CreatedAt = now
                    });
                }

                await _context.SaveChangesAsync(cancellationToken);

                // Step 8: Remove only purchased cart items after all reservations and logs succeed.
                var purchasedIds = preparedItems.Select(item => item.BookId).ToArray();
                await _context.CartItems
                    .Where(ci => ci.CartId == cartId.Value && purchasedIds.Contains(ci.BookId))
                    .ExecuteDeleteAsync(cancellationToken);

                var cartClearedAt = DateTime.UtcNow;
                await _context.Carts
                    .Where(c => c.Id == cartId.Value)
                    .ExecuteUpdateAsync(setters => setters
                        .SetProperty(c => c.UpdatedAt, cartClearedAt), cancellationToken);

                await transaction.CommitAsync(cancellationToken);
            }
            catch
            {
                await SafeRollbackAsync(transaction);
                throw;
            }
        }

        // Build and return DTO strictly outside the transaction try/catch after commit succeeds.
        return BuildOrderDetailDto(order, payment, initialTransaction);
    }

    // ── Customer Reads ──────────────────────────────────────────────────────

    public async Task<PagedResultDto<OrderSummaryDto>> GetMyOrdersAsync(
        int customerUserId,
        OrderQueryParams query,
        CancellationToken cancellationToken = default)
    {
        if (customerUserId <= 0)
            throw new OrderValidationException("Không xác định được người dùng hợp lệ.");

        query ??= new OrderQueryParams();
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 50);

        OrderStatus? filterStatus = null;
        if (!string.IsNullOrWhiteSpace(query.OrderStatus))
        {
            filterStatus = ParseOrderStatusFilter(query.OrderStatus);
        }

        // Lazily expire any overdue pending-payment orders owned by this customer before listing.
        await ExpireOverdueOrdersForCustomerAsync(customerUserId, cancellationToken);

        IQueryable<Order> ordersQuery = _context.Orders
            .AsNoTracking()
            .Where(o => o.UserId == customerUserId);

        if (filterStatus.HasValue)
        {
            ordersQuery = ordersQuery.Where(o => o.OrderStatus == filterStatus.Value);
        }

        return await ExecutePagedOrderSummaryQueryAsync(ordersQuery, page, pageSize, cancellationToken);
    }

    public async Task<OrderDetailDto> GetMyOrderDetailAsync(
        int customerUserId,
        long orderId,
        CancellationToken cancellationToken = default)
    {
        if (customerUserId <= 0)
            throw new OrderValidationException("Không xác định được người dùng hợp lệ.");

        if (orderId <= 0)
            throw new OrderValidationException("OrderId phải là số nguyên dương.");

        // Return 404 when order does not exist OR belongs to another customer (never leak OrderId existence).
        var isOwner = await _context.Orders
            .AsNoTracking()
            .AnyAsync(o => o.Id == orderId && o.UserId == customerUserId, cancellationToken);

        if (!isOwner)
            throw new OrderNotFoundException($"Không tìm thấy đơn hàng #{orderId}.");

        await ExpireOrderIfNeededAsync(orderId, cancellationToken);

        return await LoadOrderDetailOrThrowAsync(orderId, customerUserId, cancellationToken);
    }

    // ── Customer Lifecycle ──────────────────────────────────────────────────

    public async Task<OrderDetailDto> CancelOrderAsync(
        int customerUserId,
        long orderId,
        CancellationToken cancellationToken = default)
    {
        if (customerUserId <= 0)
            throw new OrderValidationException("Không xác định được người dùng hợp lệ.");

        if (orderId <= 0)
            throw new OrderValidationException("OrderId phải là số nguyên dương.");

        // Verify ownership first (404 if absent or owned by another user).
        var isOwner = await _context.Orders
            .AsNoTracking()
            .AnyAsync(o => o.Id == orderId && o.UserId == customerUserId, cancellationToken);

        if (!isOwner)
            throw new OrderNotFoundException($"Không tìm thấy đơn hàng #{orderId}.");

        // Ensure overdue VNPAY orders are transitioned to EXPIRED before customer cancel check.
        var expiredNow = await ExpireOrderIfNeededAsync(orderId, cancellationToken);
        if (expiredNow)
        {
            throw new OrderConflictException("Đơn hàng đã quá hạn thanh toán và đã tự động hủy.");
        }

        var now = DateTime.UtcNow;
        var shouldExpireAfterRollback = false;

        await using (var transaction = await _context.Database.BeginTransactionAsync(
            IsolationLevel.ReadCommitted,
            cancellationToken))
        {
            try
            {
                // Acquire X-lock on Orders row FIRST to serialize against expiration, callback, and admin updates.
                var lockedOrderRows = await _context.Orders
                    .Where(o => o.Id == orderId && o.UserId == customerUserId)
                    .ExecuteUpdateAsync(setters => setters
                        .SetProperty(o => o.UpdatedAt, now), cancellationToken);

                if (lockedOrderRows == 0)
                    throw new OrderNotFoundException($"Không tìm thấy đơn hàng #{orderId}.");

                var orderState = await _context.Orders
                    .AsNoTracking()
                    .Where(o => o.Id == orderId && o.UserId == customerUserId)
                    .Select(o => new
                    {
                        o.OrderStatus,
                        o.PaymentStatus,
                        o.ExpiresAt,
                        PaymentId = o.Payment != null ? (long?)o.Payment.Id : null,
                        PaymentMethod = o.Payment != null ? (PaymentMethod?)o.Payment.Method : null,
                        PaymentRecordStatus = o.Payment != null ? (PaymentStatus?)o.Payment.Status : null
                    })
                    .FirstOrDefaultAsync(cancellationToken);

                if (orderState == null || !orderState.PaymentId.HasValue || !orderState.PaymentMethod.HasValue)
                    throw new OrderNotFoundException($"Không tìm thấy đơn hàng #{orderId}.");

                if (orderState.OrderStatus == OrderStatus.Cancelled)
                {
                    throw new OrderConflictException("Đơn hàng đã bị hủy hoặc đã hết hạn thanh toán.");
                }

                if (orderState.OrderStatus == OrderStatus.Shipping || orderState.OrderStatus == OrderStatus.Completed)
                {
                    throw new OrderConflictException("Đơn hàng đang giao hoặc đã hoàn tất, không thể hủy.");
                }

                if (orderState.PaymentMethod.Value == PaymentMethod.Vnpay)
                {
                    // Decision #2: Customer cancelling a PAID VNPAY order returns 409 Conflict.
                    if (orderState.PaymentStatus == PaymentStatus.Paid ||
                        orderState.PaymentRecordStatus == PaymentStatus.Paid)
                    {
                        throw new OrderConflictException(
                            "Đơn hàng VNPAY đã thanh toán không thể tự hủy. Vui lòng liên hệ nhân viên để được hỗ trợ.");
                    }

                    if (orderState.OrderStatus != OrderStatus.PendingPayment)
                    {
                        throw new OrderConflictException(
                            "Đơn hàng VNPAY chỉ có thể tự hủy khi đang ở trạng thái chờ thanh toán.");
                    }

                    if (orderState.ExpiresAt.HasValue && orderState.ExpiresAt.Value <= now)
                    {
                        shouldExpireAfterRollback = true;
                        throw new OrderConflictException("Đơn hàng đã quá hạn thanh toán và đã tự động hủy.");
                    }
                }
                else
                {
                    // COD: Customer may cancel at CONFIRMED or PROCESSING (strictly before SHIPPING).
                    if (orderState.OrderStatus != OrderStatus.Confirmed &&
                        orderState.OrderStatus != OrderStatus.Processing)
                    {
                        throw new OrderConflictException("Đơn hàng hiện không ở trạng thái cho phép hủy.");
                    }
                }

                await _context.Orders
                    .Where(o => o.Id == orderId)
                    .ExecuteUpdateAsync(setters => setters
                        .SetProperty(o => o.OrderStatus, OrderStatus.Cancelled)
                        .SetProperty(o => o.PaymentStatus, PaymentStatus.Cancelled)
                        .SetProperty(o => o.UpdatedAt, now), cancellationToken);

                await _context.Payments
                    .Where(p => p.Id == orderState.PaymentId.Value)
                    .ExecuteUpdateAsync(setters => setters
                        .SetProperty(p => p.Status, PaymentStatus.Cancelled)
                        .SetProperty(p => p.UpdatedAt, now), cancellationToken);

                await _context.PaymentTransactions
                    .Where(pt => pt.PaymentId == orderState.PaymentId.Value && pt.Status == PaymentStatus.Pending)
                    .ExecuteUpdateAsync(setters => setters
                        .SetProperty(pt => pt.Status, PaymentStatus.Cancelled)
                        .SetProperty(pt => pt.CompletedAt, now), cancellationToken);

                await ReleaseOrderInventoryReservationAsync(
                    orderId,
                    actorUserId: customerUserId,
                    now,
                    cancellationToken);

                await transaction.CommitAsync(cancellationToken);
            }
            catch
            {
                await SafeRollbackAsync(transaction);
                if (!shouldExpireAfterRollback)
                    throw;
            }
        }

        if (shouldExpireAfterRollback)
        {
            await ExpireOrderIfNeededAsync(orderId, cancellationToken);
            throw new OrderConflictException("Đơn hàng đã quá hạn thanh toán và đã tự động hủy.");
        }

        return await LoadOrderDetailOrThrowAsync(orderId, customerUserId, cancellationToken);
    }

    public async Task<OrderDetailDto> MockVnpayCallbackAsync(
        int customerUserId,
        long orderId,
        MockVnpayCallbackDto dto,
        CancellationToken cancellationToken = default)
    {
        if (customerUserId <= 0)
            throw new OrderValidationException("Không xác định được người dùng hợp lệ.");

        if (orderId <= 0)
            throw new OrderValidationException("OrderId phải là số nguyên dương.");

        if (dto == null)
            throw new OrderValidationException("Dữ liệu callback thanh toán không được để trống.");

        var txnRef = ValidateRequiredText(dto.TxnRef, "Mã giao dịch thanh toán (TxnRef)", 100);
        var outcome = ParseMockOutcome(dto.Outcome);

        // Verify ownership first (404 if absent or owned by another user).
        var isOwner = await _context.Orders
            .AsNoTracking()
            .AnyAsync(o => o.Id == orderId && o.UserId == customerUserId, cancellationToken);

        if (!isOwner)
            throw new OrderNotFoundException($"Không tìm thấy đơn hàng #{orderId}.");

        // Expire overdue orders before evaluating pending callback.
        await ExpireOrderIfNeededAsync(orderId, cancellationToken);

        var now = DateTime.UtcNow;
        var shouldExpireAfterRollback = false;

        await using (var transaction = await _context.Database.BeginTransactionAsync(
            IsolationLevel.ReadCommitted,
            cancellationToken))
        {
            try
            {
                // Acquire X-lock on Orders row FIRST to serialize against concurrent callbacks/cancel/expiration.
                var lockedOrderRows = await _context.Orders
                    .Where(o => o.Id == orderId && o.UserId == customerUserId)
                    .ExecuteUpdateAsync(setters => setters
                        .SetProperty(o => o.UpdatedAt, now), cancellationToken);

                if (lockedOrderRows == 0)
                    throw new OrderNotFoundException($"Không tìm thấy đơn hàng #{orderId}.");

                var orderState = await _context.Orders
                    .AsNoTracking()
                    .Where(o => o.Id == orderId && o.UserId == customerUserId)
                    .Select(o => new
                    {
                        o.OrderStatus,
                        o.PaymentStatus,
                        o.ExpiresAt,
                        PaymentId = o.Payment != null ? (long?)o.Payment.Id : null,
                        PaymentMethod = o.Payment != null ? (PaymentMethod?)o.Payment.Method : null,
                        PaymentAmount = o.Payment != null ? o.Payment.Amount : 0L,
                        PaymentRecordStatus = o.Payment != null ? (PaymentStatus?)o.Payment.Status : null
                    })
                    .FirstOrDefaultAsync(cancellationToken);

                if (orderState == null || !orderState.PaymentId.HasValue || !orderState.PaymentMethod.HasValue)
                    throw new OrderNotFoundException($"Không tìm thấy đơn hàng #{orderId}.");

                if (orderState.PaymentMethod.Value != PaymentMethod.Vnpay)
                {
                    throw new OrderConflictException("Đơn hàng COD không hỗ trợ xác nhận thanh toán VNPAY.");
                }

                var targetTxn = await _context.PaymentTransactions
                    .AsNoTracking()
                    .Where(pt => pt.PaymentId == orderState.PaymentId.Value && pt.TxnRef == txnRef)
                    .Select(pt => new { pt.Id, pt.Status })
                    .FirstOrDefaultAsync(cancellationToken);

                if (targetTxn == null)
                {
                    throw new OrderNotFoundException($"Không tìm thấy mã giao dịch \"{txnRef}\" cho đơn hàng #{orderId}.");
                }

                // Decision #4: Idempotent by TxnRef; never overwrite an already-completed transaction result.
                var isIdempotentNoOp =
                    (targetTxn.Status == PaymentStatus.Paid && outcome == PaymentStatus.Paid) ||
                    (targetTxn.Status == PaymentStatus.Failed && outcome == PaymentStatus.Failed);

                if (isIdempotentNoOp)
                {
                    // Roll back the lock-acquisition UpdatedAt touch so duplicate callbacks are a pure no-op.
                    await SafeRollbackAsync(transaction);
                }
                else
                {
                    if (targetTxn.Status == PaymentStatus.Paid)
                    {
                        throw new OrderConflictException(
                            "Giao dịch này đã hoàn tất thành công trước đó, không thể ghi đè sang trạng thái thất bại.");
                    }

                    if (targetTxn.Status == PaymentStatus.Failed)
                    {
                        throw new OrderConflictException(
                            "Giao dịch này đã thất bại trước đó. Vui lòng sử dụng mã giao dịch mới để thử thanh toán lại.");
                    }

                    if (targetTxn.Status != PaymentStatus.Pending)
                    {
                        throw new OrderConflictException(
                            "Giao dịch thanh toán đã hết hạn hoặc bị hủy, không thể tiếp tục xử lý.");
                    }

                    if (orderState.OrderStatus != OrderStatus.PendingPayment ||
                        orderState.PaymentStatus != PaymentStatus.Pending ||
                        orderState.PaymentRecordStatus != PaymentStatus.Pending)
                    {
                        throw new OrderConflictException("Đơn hàng không còn ở trạng thái chờ thanh toán.");
                    }

                    if (orderState.ExpiresAt.HasValue && orderState.ExpiresAt.Value <= now)
                    {
                        shouldExpireAfterRollback = true;
                        throw new OrderConflictException("Đơn hàng đã quá hạn thanh toán.");
                    }

                    if (outcome == PaymentStatus.Paid)
                    {
                        var gatewayTxnNo = GenerateMockGatewayTxnNo(now);
                        const string paidRawJson = "{\"mode\":\"MOCK_VNPAY\",\"outcome\":\"PAID\",\"responseCode\":\"00\"}";

                        await _context.PaymentTransactions
                            .Where(pt => pt.Id == targetTxn.Id && pt.Status == PaymentStatus.Pending)
                            .ExecuteUpdateAsync(setters => setters
                                .SetProperty(pt => pt.Status, PaymentStatus.Paid)
                                .SetProperty(pt => pt.GatewayTxnNo, gatewayTxnNo)
                                .SetProperty(pt => pt.BankCode, "MOCKBANK")
                                .SetProperty(pt => pt.ResponseCode, "00")
                                .SetProperty(pt => pt.IsSignatureValid, true)
                                .SetProperty(pt => pt.RawResponse, paidRawJson)
                                .SetProperty(pt => pt.CompletedAt, now), cancellationToken);

                        await _context.Payments
                            .Where(p => p.Id == orderState.PaymentId.Value)
                            .ExecuteUpdateAsync(setters => setters
                                .SetProperty(p => p.Status, PaymentStatus.Paid)
                                .SetProperty(p => p.PaidAt, now)
                                .SetProperty(p => p.UpdatedAt, now), cancellationToken);

                        await _context.Orders
                            .Where(o => o.Id == orderId)
                            .ExecuteUpdateAsync(setters => setters
                                .SetProperty(o => o.OrderStatus, OrderStatus.Confirmed)
                                .SetProperty(o => o.PaymentStatus, PaymentStatus.Paid)
                                .SetProperty(o => o.PaidAt, now)
                                .SetProperty(o => o.UpdatedAt, now), cancellationToken);

                        // Inventory was already reserved at CheckoutAsync — MUST NOT reserve a second time.
                    }
                    else
                    {
                        // FAILED: Permanently mark current TxnRef as FAILED, keep Order in PENDING_PAYMENT until ExpiresAt,
                        // and issue a brand-new Pending PaymentTransaction with a unique TxnRef for retry.
                        const string failedRawJson = "{\"mode\":\"MOCK_VNPAY\",\"outcome\":\"FAILED\",\"responseCode\":\"24\"}";

                        await _context.PaymentTransactions
                            .Where(pt => pt.Id == targetTxn.Id && pt.Status == PaymentStatus.Pending)
                            .ExecuteUpdateAsync(setters => setters
                                .SetProperty(pt => pt.Status, PaymentStatus.Failed)
                                .SetProperty(pt => pt.BankCode, "MOCKBANK")
                                .SetProperty(pt => pt.ResponseCode, "24")
                                .SetProperty(pt => pt.IsSignatureValid, true)
                                .SetProperty(pt => pt.RawResponse, failedRawJson)
                                .SetProperty(pt => pt.CompletedAt, now), cancellationToken);

                        var retryTransaction = new PaymentTransaction
                        {
                            PaymentId = orderState.PaymentId.Value,
                            TxnRef = GenerateTxnRef(now),
                            Gateway = GatewayVnpay,
                            Amount = orderState.PaymentAmount,
                            Status = PaymentStatus.Pending,
                            ExpiredAt = orderState.ExpiresAt,
                            CreatedAt = now
                        };
                        _context.PaymentTransactions.Add(retryTransaction);

                        try
                        {
                            await _context.SaveChangesAsync(cancellationToken);
                        }
                        catch (DbUpdateException ex) when (IsUniqueConstraintViolation(ex, TxnRefUniqueConstraint))
                        {
                            throw new OrderConflictException(
                                "Không thể khởi tạo mã giao dịch thanh toán lại duy nhất. Vui lòng thử lại.");
                        }
                    }

                    await transaction.CommitAsync(cancellationToken);
                }
            }
            catch
            {
                await SafeRollbackAsync(transaction);
                if (!shouldExpireAfterRollback)
                    throw;
            }
        }

        if (shouldExpireAfterRollback)
        {
            await ExpireOrderIfNeededAsync(orderId, cancellationToken);
            throw new OrderConflictException("Đơn hàng đã quá hạn thanh toán và đã tự động hủy.");
        }

        return await LoadOrderDetailOrThrowAsync(orderId, customerUserId, cancellationToken);
    }

    // ── Expiration ──────────────────────────────────────────────────────────

    public async Task<int> ExpirePendingOrdersAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        var overdueOrderIds = await _context.Orders
            .AsNoTracking()
            .Where(o =>
                o.OrderStatus == OrderStatus.PendingPayment &&
                o.PaymentStatus == PaymentStatus.Pending &&
                o.ExpiresAt != null &&
                o.ExpiresAt <= now)
            .OrderBy(o => o.ExpiresAt)
            .ThenBy(o => o.Id)
            .Take(ExpirationBatchSize)
            .Select(o => o.Id)
            .ToListAsync(cancellationToken);

        var expiredCount = 0;
        foreach (var orderId in overdueOrderIds)
        {
            if (await ExpireOrderIfNeededAsync(orderId, cancellationToken))
            {
                expiredCount++;
            }
        }

        return expiredCount;
    }

    public async Task<bool> ExpireOrderIfNeededAsync(
        long orderId,
        CancellationToken cancellationToken = default)
    {
        if (orderId <= 0)
            return false;

        var now = DateTime.UtcNow;

        // Fast read-only pre-check avoids opening a write transaction for non-overdue orders.
        var isCandidate = await _context.Orders
            .AsNoTracking()
            .AnyAsync(o =>
                o.Id == orderId &&
                o.OrderStatus == OrderStatus.PendingPayment &&
                o.PaymentStatus == PaymentStatus.Pending &&
                o.ExpiresAt != null &&
                o.ExpiresAt <= now, cancellationToken);

        if (!isCandidate)
            return false;

        await using var transaction = await _context.Database.BeginTransactionAsync(
            IsolationLevel.ReadCommitted,
            cancellationToken);
        try
        {
            // Conditional atomic UPDATE acquires X-lock on Orders row and prevents double-release across concurrent callers.
            var transitionedRows = await _context.Orders
                .Where(o =>
                    o.Id == orderId &&
                    o.OrderStatus == OrderStatus.PendingPayment &&
                    o.PaymentStatus == PaymentStatus.Pending &&
                    o.ExpiresAt != null &&
                    o.ExpiresAt <= now)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(o => o.OrderStatus, OrderStatus.Cancelled)
                    .SetProperty(o => o.PaymentStatus, PaymentStatus.Expired)
                    .SetProperty(o => o.UpdatedAt, now), cancellationToken);

            if (transitionedRows == 0)
            {
                await transaction.CommitAsync(cancellationToken);
                return false;
            }

            var paymentId = await _context.Payments
                .AsNoTracking()
                .Where(p => p.OrderId == orderId)
                .Select(p => (long?)p.Id)
                .FirstOrDefaultAsync(cancellationToken);

            if (paymentId.HasValue)
            {
                await _context.Payments
                    .Where(p => p.Id == paymentId.Value && p.Status == PaymentStatus.Pending)
                    .ExecuteUpdateAsync(setters => setters
                        .SetProperty(p => p.Status, PaymentStatus.Expired)
                        .SetProperty(p => p.UpdatedAt, now), cancellationToken);

                await _context.PaymentTransactions
                    .Where(pt => pt.PaymentId == paymentId.Value && pt.Status == PaymentStatus.Pending)
                    .ExecuteUpdateAsync(setters => setters
                        .SetProperty(pt => pt.Status, PaymentStatus.Expired)
                        .SetProperty(pt => pt.CompletedAt, now), cancellationToken);
            }

            await ReleaseOrderInventoryReservationAsync(
                orderId,
                actorUserId: null,
                now,
                cancellationToken);

            await transaction.CommitAsync(cancellationToken);
            return true;
        }
        catch
        {
            await SafeRollbackAsync(transaction);
            throw;
        }
    }

    // ── Staff / Admin ───────────────────────────────────────────────────────

    public async Task<PagedResultDto<OrderSummaryDto>> GetOrdersAsync(
        AdminOrderQueryParams query,
        CancellationToken cancellationToken = default)
    {
        query ??= new AdminOrderQueryParams();
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 50);

        OrderStatus? filterOrderStatus = null;
        if (!string.IsNullOrWhiteSpace(query.OrderStatus))
        {
            filterOrderStatus = ParseOrderStatusFilter(query.OrderStatus);
        }

        PaymentStatus? filterPaymentStatus = null;
        if (!string.IsNullOrWhiteSpace(query.PaymentStatus))
        {
            filterPaymentStatus = ParsePaymentStatusFilter(query.PaymentStatus);
        }

        PaymentMethod? filterPaymentMethod = null;
        if (!string.IsNullOrWhiteSpace(query.PaymentMethod))
        {
            filterPaymentMethod = ParseCheckoutPaymentMethod(query.PaymentMethod);
        }

        // Keep overdue orders synchronized before returning operational listings.
        await ExpirePendingOrdersAsync(cancellationToken);

        IQueryable<Order> ordersQuery = _context.Orders.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            ordersQuery = ordersQuery.Where(o =>
                o.OrderCode.Contains(term) ||
                o.ReceiverName.Contains(term) ||
                o.ReceiverPhone.Contains(term));
        }

        if (filterOrderStatus.HasValue)
        {
            ordersQuery = ordersQuery.Where(o => o.OrderStatus == filterOrderStatus.Value);
        }

        if (filterPaymentStatus.HasValue)
        {
            ordersQuery = ordersQuery.Where(o => o.PaymentStatus == filterPaymentStatus.Value);
        }

        if (filterPaymentMethod.HasValue)
        {
            ordersQuery = ordersQuery.Where(o => o.Payment != null && o.Payment.Method == filterPaymentMethod.Value);
        }

        if (query.RequiresReview.HasValue)
        {
            var requiresReview = query.RequiresReview.Value;
            ordersQuery = ordersQuery.Where(o => o.Payment != null && o.Payment.RequiresReview == requiresReview);
        }

        return await ExecutePagedOrderSummaryQueryAsync(ordersQuery, page, pageSize, cancellationToken);
    }

    public async Task<OrderDetailDto> GetOrderDetailAsync(
        long orderId,
        CancellationToken cancellationToken = default)
    {
        if (orderId <= 0)
            throw new OrderValidationException("OrderId phải là số nguyên dương.");

        await ExpireOrderIfNeededAsync(orderId, cancellationToken);

        return await LoadOrderDetailOrThrowAsync(orderId, expectedCustomerUserId: null, cancellationToken);
    }

    public async Task<OrderDetailDto> UpdateOrderStatusAsync(
        long orderId,
        UpdateOrderStatusDto dto,
        int actorUserId,
        CancellationToken cancellationToken = default)
    {
        if (orderId <= 0)
            throw new OrderValidationException("OrderId phải là số nguyên dương.");

        if (actorUserId <= 0)
            throw new OrderValidationException("Không xác định được người thực hiện cập nhật trạng thái.");

        if (dto == null)
            throw new OrderValidationException("Dữ liệu cập nhật trạng thái đơn hàng không được để trống.");

        var targetStatus = ParseAdminTargetOrderStatus(dto.TargetStatus);

        // Expire overdue pending-payment orders before allowing operational state transitions.
        await ExpireOrderIfNeededAsync(orderId, cancellationToken);

        var now = DateTime.UtcNow;

        await using (var transaction = await _context.Database.BeginTransactionAsync(
            IsolationLevel.ReadCommitted,
            cancellationToken))
        {
            try
            {
                // Acquire X-lock on Orders row FIRST.
                var lockedOrderRows = await _context.Orders
                    .Where(o => o.Id == orderId)
                    .ExecuteUpdateAsync(setters => setters
                        .SetProperty(o => o.UpdatedAt, now), cancellationToken);

                if (lockedOrderRows == 0)
                    throw new OrderNotFoundException($"Không tìm thấy đơn hàng #{orderId}.");

                var orderState = await _context.Orders
                    .AsNoTracking()
                    .Where(o => o.Id == orderId)
                    .Select(o => new
                    {
                        o.OrderStatus,
                        o.PaymentStatus,
                        PaymentId = o.Payment != null ? (long?)o.Payment.Id : null,
                        PaymentMethod = o.Payment != null ? (PaymentMethod?)o.Payment.Method : null,
                        PaymentRecordStatus = o.Payment != null ? (PaymentStatus?)o.Payment.Status : null
                    })
                    .FirstOrDefaultAsync(cancellationToken);

                if (orderState == null || !orderState.PaymentId.HasValue || !orderState.PaymentMethod.HasValue)
                    throw new OrderNotFoundException($"Không tìm thấy đơn hàng #{orderId}.");

                switch (targetStatus)
                {
                    case OrderStatus.Processing:
                        if (orderState.OrderStatus != OrderStatus.Confirmed)
                        {
                            throw new OrderConflictException(
                                "Chỉ có thể chuyển sang PROCESSING từ trạng thái CONFIRMED.");
                        }

                        await _context.Orders
                            .Where(o => o.Id == orderId)
                            .ExecuteUpdateAsync(setters => setters
                                .SetProperty(o => o.OrderStatus, OrderStatus.Processing)
                                .SetProperty(o => o.UpdatedAt, now), cancellationToken);
                        break;

                    case OrderStatus.Shipping:
                        if (orderState.OrderStatus != OrderStatus.Processing)
                        {
                            throw new OrderConflictException(
                                "Chỉ có thể chuyển sang SHIPPING từ trạng thái PROCESSING.");
                        }

                        await CommitOrderInventoryAtShippingAsync(orderId, actorUserId, now, cancellationToken);

                        await _context.Orders
                            .Where(o => o.Id == orderId)
                            .ExecuteUpdateAsync(setters => setters
                                .SetProperty(o => o.OrderStatus, OrderStatus.Shipping)
                                .SetProperty(o => o.UpdatedAt, now), cancellationToken);
                        break;

                    case OrderStatus.Completed:
                        if (orderState.OrderStatus != OrderStatus.Shipping)
                        {
                            throw new OrderConflictException(
                                "Chỉ có thể chuyển sang COMPLETED từ trạng thái SHIPPING.");
                        }

                        var markCodAsPaid =
                            orderState.PaymentMethod.Value == PaymentMethod.Cod &&
                            orderState.PaymentRecordStatus == PaymentStatus.Pending;

                        if (markCodAsPaid)
                        {
                            await _context.Orders
                                .Where(o => o.Id == orderId)
                                .ExecuteUpdateAsync(setters => setters
                                    .SetProperty(o => o.OrderStatus, OrderStatus.Completed)
                                    .SetProperty(o => o.PaymentStatus, PaymentStatus.Paid)
                                    .SetProperty(o => o.PaidAt, now)
                                    .SetProperty(o => o.UpdatedAt, now), cancellationToken);

                            await _context.Payments
                                .Where(p => p.Id == orderState.PaymentId.Value)
                                .ExecuteUpdateAsync(setters => setters
                                    .SetProperty(p => p.Status, PaymentStatus.Paid)
                                    .SetProperty(p => p.PaidAt, now)
                                    .SetProperty(p => p.UpdatedAt, now), cancellationToken);
                        }
                        else
                        {
                            await _context.Orders
                                .Where(o => o.Id == orderId)
                                .ExecuteUpdateAsync(setters => setters
                                    .SetProperty(o => o.OrderStatus, OrderStatus.Completed)
                                    .SetProperty(o => o.UpdatedAt, now), cancellationToken);
                        }
                        break;

                    case OrderStatus.Cancelled:
                        if (orderState.OrderStatus != OrderStatus.PendingPayment &&
                            orderState.OrderStatus != OrderStatus.Confirmed &&
                            orderState.OrderStatus != OrderStatus.Processing)
                        {
                            throw new OrderConflictException(
                                "Chỉ có thể hủy đơn hàng trước khi chuyển sang trạng thái SHIPPING.");
                        }

                        var isPaidVnpay =
                            orderState.PaymentMethod.Value == PaymentMethod.Vnpay &&
                            (orderState.PaymentStatus == PaymentStatus.Paid ||
                             orderState.PaymentRecordStatus == PaymentStatus.Paid);

                        if (isPaidVnpay)
                        {
                            // Preserve Paid status and flag RequiresReview for manual refund processing.
                            await _context.Orders
                                .Where(o => o.Id == orderId)
                                .ExecuteUpdateAsync(setters => setters
                                    .SetProperty(o => o.OrderStatus, OrderStatus.Cancelled)
                                    .SetProperty(o => o.UpdatedAt, now), cancellationToken);

                            await _context.Payments
                                .Where(p => p.Id == orderState.PaymentId.Value)
                                .ExecuteUpdateAsync(setters => setters
                                    .SetProperty(p => p.RequiresReview, true)
                                    .SetProperty(p => p.UpdatedAt, now), cancellationToken);
                        }
                        else
                        {
                            await _context.Orders
                                .Where(o => o.Id == orderId)
                                .ExecuteUpdateAsync(setters => setters
                                    .SetProperty(o => o.OrderStatus, OrderStatus.Cancelled)
                                    .SetProperty(o => o.PaymentStatus, PaymentStatus.Cancelled)
                                    .SetProperty(o => o.UpdatedAt, now), cancellationToken);

                            await _context.Payments
                                .Where(p => p.Id == orderState.PaymentId.Value)
                                .ExecuteUpdateAsync(setters => setters
                                    .SetProperty(p => p.Status, PaymentStatus.Cancelled)
                                    .SetProperty(p => p.UpdatedAt, now), cancellationToken);

                            await _context.PaymentTransactions
                                .Where(pt => pt.PaymentId == orderState.PaymentId.Value && pt.Status == PaymentStatus.Pending)
                                .ExecuteUpdateAsync(setters => setters
                                    .SetProperty(pt => pt.Status, PaymentStatus.Cancelled)
                                    .SetProperty(pt => pt.CompletedAt, now), cancellationToken);
                        }

                        await ReleaseOrderInventoryReservationAsync(orderId, actorUserId, now, cancellationToken);
                        break;

                    default:
                        throw new OrderValidationException(
                            "Trạng thái đích chỉ chấp nhận: PROCESSING, SHIPPING, COMPLETED, CANCELLED.");
                }

                await transaction.CommitAsync(cancellationToken);
            }
            catch
            {
                await SafeRollbackAsync(transaction);
                throw;
            }
        }

        return await LoadOrderDetailOrThrowAsync(orderId, expectedCustomerUserId: null, cancellationToken);
    }

    // ── Private Helpers ─────────────────────────────────────────────────────

    private sealed record PreparedOrderItem(
        int BookId,
        string BookTitleSnapshot,
        long UnitPrice,
        int Quantity,
        long LineTotal);

    private async Task ExpireOverdueOrdersForCustomerAsync(
        int customerUserId,
        CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;

        var overdueIds = await _context.Orders
            .AsNoTracking()
            .Where(o =>
                o.UserId == customerUserId &&
                o.OrderStatus == OrderStatus.PendingPayment &&
                o.PaymentStatus == PaymentStatus.Pending &&
                o.ExpiresAt != null &&
                o.ExpiresAt <= now)
            .OrderBy(o => o.ExpiresAt)
            .ThenBy(o => o.Id)
            .Take(ExpirationBatchSize)
            .Select(o => o.Id)
            .ToListAsync(cancellationToken);

        foreach (var orderId in overdueIds)
        {
            await ExpireOrderIfNeededAsync(orderId, cancellationToken);
        }
    }

    /// <summary>
    /// Releases reserved inventory for all items of an order in BookId ASC order and records ORDER_RELEASE logs.
    /// Must be invoked inside an active database transaction while holding X-lock on the parent Order row.
    /// </summary>
    private async Task ReleaseOrderInventoryReservationAsync(
        long orderId,
        int? actorUserId,
        DateTime now,
        CancellationToken cancellationToken)
    {
        // All callers have successfully transitioned the locked order to Cancelled.
        // An unpaid cancellation/expiry releases one voucher use. Paid cancellations keep
        // the usage reserved for the existing manual-refund flow.
        var promotionId = await _context.Orders.AsNoTracking()
            .Where(o => o.Id == orderId && o.OrderStatus == OrderStatus.Cancelled && o.PaymentStatus != PaymentStatus.Paid)
            .Select(o => o.PromotionId).SingleOrDefaultAsync(cancellationToken);
        if (promotionId.HasValue)
            await _context.Promotions.Where(p => p.Id == promotionId.Value && p.UsedCount > 0)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.UsedCount, p => p.UsedCount - 1), cancellationToken);

        var items = await _context.OrderItems
            .AsNoTracking()
            .Where(oi => oi.OrderId == orderId)
            .OrderBy(oi => oi.BookId)
            .Select(oi => new { oi.BookId, oi.Quantity, oi.BookTitleSnapshot })
            .ToListAsync(cancellationToken);

        foreach (var item in items)
        {
            var releasedRows = await _context.Inventory
                .Where(i => i.BookId == item.BookId && i.QuantityReserved >= item.Quantity)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(i => i.QuantityReserved, i => i.QuantityReserved - item.Quantity)
                    .SetProperty(i => i.UpdatedAt, now), cancellationToken);

            if (releasedRows == 0)
            {
                throw new OrderConflictException(
                    $"Không thể giải phóng tồn kho đang giữ cho sách \"{item.BookTitleSnapshot}\".");
            }

            _context.InventoryLogs.Add(new InventoryLog
            {
                BookId = item.BookId,
                ChangeQty = 0,
                QuantityOnHandChange = 0,
                QuantityReservedChange = -item.Quantity,
                Reason = ReasonOrderRelease,
                OrderId = orderId,
                CreatedBy = actorUserId,
                CreatedAt = now
            });
        }

        await _context.SaveChangesAsync(cancellationToken);
    }

    /// <summary>
    /// Deducts both QuantityOnHand and QuantityReserved in BookId ASC order when an order enters SHIPPING,
    /// recording ORDER_CONFIRM audit logs. Must be called inside an active transaction holding X-lock on Orders.
    /// </summary>
    private async Task CommitOrderInventoryAtShippingAsync(
        long orderId,
        int actorUserId,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var items = await _context.OrderItems
            .AsNoTracking()
            .Where(oi => oi.OrderId == orderId)
            .OrderBy(oi => oi.BookId)
            .Select(oi => new { oi.BookId, oi.Quantity, oi.BookTitleSnapshot })
            .ToListAsync(cancellationToken);

        foreach (var item in items)
        {
            var confirmedRows = await _context.Inventory
                .Where(i =>
                    i.BookId == item.BookId &&
                    i.QuantityOnHand >= item.Quantity &&
                    i.QuantityReserved >= item.Quantity)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(i => i.QuantityOnHand, i => i.QuantityOnHand - item.Quantity)
                    .SetProperty(i => i.QuantityReserved, i => i.QuantityReserved - item.Quantity)
                    .SetProperty(i => i.UpdatedAt, now), cancellationToken);

            if (confirmedRows == 0)
            {
                throw new OrderConflictException(
                    $"Tồn kho hiện tại không đủ để xuất giao sách \"{item.BookTitleSnapshot}\".");
            }

            _context.InventoryLogs.Add(new InventoryLog
            {
                BookId = item.BookId,
                ChangeQty = -item.Quantity,
                QuantityOnHandChange = -item.Quantity,
                QuantityReservedChange = -item.Quantity,
                Reason = ReasonOrderConfirm,
                OrderId = orderId,
                CreatedBy = actorUserId,
                CreatedAt = now
            });
        }

        await _context.SaveChangesAsync(cancellationToken);
    }

    private async Task<PagedResultDto<OrderSummaryDto>> ExecutePagedOrderSummaryQueryAsync(
        IQueryable<Order> ordersQuery,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        var totalCount = await ordersQuery.CountAsync(cancellationToken);

        var rows = await ordersQuery
            .OrderByDescending(o => o.CreatedAt)
            .ThenByDescending(o => o.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(o => new
            {
                o.Id,
                o.OrderCode,
                o.ReceiverName,
                o.ReceiverPhone,
                o.OrderStatus,
                o.PaymentStatus,
                PaymentMethod = o.Payment != null ? (PaymentMethod?)o.Payment.Method : null,
                RequiresReview = o.Payment != null && o.Payment.RequiresReview,
                TotalItems = o.OrderItems.Sum(i => i.Quantity),
                o.Subtotal,
                o.ShippingFee,
                o.DiscountAmount,
                o.TotalAmount,
                o.ExpiresAt,
                o.PaidAt,
                o.CreatedAt
            })
            .ToListAsync(cancellationToken);

        var items = rows.Select(r => new OrderSummaryDto
        {
            Id = r.Id,
            OrderCode = r.OrderCode,
            ReceiverName = r.ReceiverName,
            ReceiverPhone = r.ReceiverPhone,
            OrderStatus = OrderStatusToString(r.OrderStatus),
            PaymentStatus = PaymentStatusToString(r.PaymentStatus),
            PaymentMethod = r.PaymentMethod.HasValue ? PaymentMethodToString(r.PaymentMethod.Value) : string.Empty,
            TotalItems = r.TotalItems,
            Subtotal = r.Subtotal,
            ShippingFee = r.ShippingFee,
            DiscountAmount = r.DiscountAmount,
            TotalAmount = r.TotalAmount,
            RequiresReview = r.RequiresReview,
            ExpiresAt = AsUtc(r.ExpiresAt),
            PaidAt = AsUtc(r.PaidAt),
            CreatedAt = AsUtc(r.CreatedAt)
        }).ToList();

        return new PagedResultDto<OrderSummaryDto>
        {
            Items = items,
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize,
            TotalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)pageSize)
        };
    }

    private async Task<OrderDetailDto> LoadOrderDetailOrThrowAsync(
        long orderId,
        int? expectedCustomerUserId,
        CancellationToken cancellationToken)
    {
        var query = _context.Orders
            .AsNoTracking()
            .Include(o => o.OrderItems)
            .Include(o => o.Payment)
                .ThenInclude(p => p!.Transactions)
            .Where(o => o.Id == orderId);

        if (expectedCustomerUserId.HasValue)
        {
            query = query.Where(o => o.UserId == expectedCustomerUserId.Value);
        }

        var order = await query.FirstOrDefaultAsync(cancellationToken);
        if (order == null || order.Payment == null)
            throw new OrderNotFoundException($"Không tìm thấy đơn hàng #{orderId}.");

        var relevantTxn = SelectSummaryTransaction(order.Payment);
        return BuildOrderDetailDto(order, order.Payment, relevantTxn);
    }

    /// <summary>
    /// Selects the sanitized transaction to expose in PaymentSummaryDto:
    /// null for COD; for VNPAY prefers Paid transaction, then active Pending retry transaction, then latest.
    /// </summary>
    private static PaymentTransaction? SelectSummaryTransaction(Payment payment)
    {
        if (payment.Method != PaymentMethod.Vnpay || payment.Transactions.Count == 0)
            return null;

        return payment.Transactions
                   .OrderByDescending(t => t.CompletedAt ?? t.CreatedAt)
                   .ThenByDescending(t => t.Id)
                   .FirstOrDefault(t => t.Status == PaymentStatus.Paid)
               ?? payment.Transactions
                   .OrderByDescending(t => t.CreatedAt)
                   .ThenByDescending(t => t.Id)
                   .FirstOrDefault(t => t.Status == PaymentStatus.Pending)
               ?? payment.Transactions
                   .OrderByDescending(t => t.CreatedAt)
                   .ThenByDescending(t => t.Id)
                   .FirstOrDefault();
    }

    [GeneratedRegex(@"^[0-9+\-\s]{8,20}$")]
    private static partial Regex ReceiverPhoneRegex();

    private static string ValidateRequiredText(string? value, string fieldLabel, int maxLength)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed))
            throw new OrderValidationException($"{fieldLabel} là bắt buộc.");

        if (trimmed.Length > maxLength)
            throw new OrderValidationException($"{fieldLabel} không được vượt quá {maxLength} ký tự.");

        return trimmed;
    }

    private static string ValidateReceiverPhone(string? value)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed))
            throw new OrderValidationException("Số điện thoại người nhận là bắt buộc.");

        if (trimmed.Length < 8 || trimmed.Length > 20 || !ReceiverPhoneRegex().IsMatch(trimmed))
            throw new OrderValidationException("Số điện thoại người nhận không hợp lệ.");

        return trimmed;
    }

    private static PaymentMethod ParseCheckoutPaymentMethod(string? value)
    {
        var trimmed = value?.Trim();
        return trimmed switch
        {
            "COD" => PaymentMethod.Cod,
            "VNPAY" => PaymentMethod.Vnpay,
            _ => throw new OrderValidationException("Phương thức thanh toán chỉ chấp nhận COD hoặc VNPAY.")
        };
    }

    private static PaymentStatus ParseMockOutcome(string? value)
    {
        var trimmed = value?.Trim();
        return trimmed switch
        {
            "PAID" => PaymentStatus.Paid,
            "FAILED" => PaymentStatus.Failed,
            _ => throw new OrderValidationException("Kết quả thanh toán mô phỏng chỉ chấp nhận PAID hoặc FAILED.")
        };
    }

    private static OrderStatus ParseOrderStatusFilter(string value)
    {
        var trimmed = value.Trim();
        return trimmed switch
        {
            "PENDING_PAYMENT" => OrderStatus.PendingPayment,
            "CONFIRMED" => OrderStatus.Confirmed,
            "PROCESSING" => OrderStatus.Processing,
            "SHIPPING" => OrderStatus.Shipping,
            "COMPLETED" => OrderStatus.Completed,
            "CANCELLED" => OrderStatus.Cancelled,
            _ => throw new OrderValidationException(
                "OrderStatus chỉ chấp nhận: PENDING_PAYMENT, CONFIRMED, PROCESSING, SHIPPING, COMPLETED, CANCELLED.")
        };
    }

    private static PaymentStatus ParsePaymentStatusFilter(string value)
    {
        var trimmed = value.Trim();
        return trimmed switch
        {
            "PENDING" => PaymentStatus.Pending,
            "PAID" => PaymentStatus.Paid,
            "FAILED" => PaymentStatus.Failed,
            "CANCELLED" => PaymentStatus.Cancelled,
            "EXPIRED" => PaymentStatus.Expired,
            _ => throw new OrderValidationException(
                "PaymentStatus chỉ chấp nhận: PENDING, PAID, FAILED, CANCELLED, EXPIRED.")
        };
    }

    private static OrderStatus ParseAdminTargetOrderStatus(string? value)
    {
        var trimmed = value?.Trim();
        return trimmed switch
        {
            "PROCESSING" => OrderStatus.Processing,
            "SHIPPING" => OrderStatus.Shipping,
            "COMPLETED" => OrderStatus.Completed,
            "CANCELLED" => OrderStatus.Cancelled,
            _ => throw new OrderValidationException(
                "Trạng thái đích chỉ chấp nhận: PROCESSING, SHIPPING, COMPLETED, CANCELLED.")
        };
    }

    /// <summary>
    /// Generates a 25-character ASCII OrderCode (fits varchar(30) UQ_Orders_OrderCode).
    /// Format: ORD + yyyyMMddHHmmss (14) + 8 uppercase cryptographic hex chars.
    /// </summary>
    private static string GenerateOrderCode(DateTime utcNow)
    {
        return $"ORD{utcNow.ToString("yyyyMMddHHmmss", CultureInfo.InvariantCulture)}{RandomNumberGenerator.GetHexString(8, lowercase: false)}";
    }

    /// <summary>
    /// Generates a 32-character ASCII TxnRef (fits varchar(100) UQ_PaymentTransactions_TxnRef).
    /// Format: VNP + yyyyMMddHHmmssfff (17) + 12 uppercase cryptographic hex chars.
    /// </summary>
    private static string GenerateTxnRef(DateTime utcNow)
    {
        return $"VNP{utcNow.ToString("yyyyMMddHHmmssfff", CultureInfo.InvariantCulture)}{RandomNumberGenerator.GetHexString(12, lowercase: false)}";
    }

    /// <summary>
    /// Generates a 27-character ASCII mock gateway reference (fits varchar(100) GatewayTxnNo).
    /// </summary>
    private static string GenerateMockGatewayTxnNo(DateTime utcNow)
    {
        return $"MOCK{utcNow.ToString("yyyyMMddHHmmssfff", CultureInfo.InvariantCulture)}{RandomNumberGenerator.GetHexString(6, lowercase: false)}";
    }

    private static OrderDetailDto BuildOrderDetailDto(
        Order order,
        Payment payment,
        PaymentTransaction? transaction)
    {
        return new OrderDetailDto
        {
            Id = order.Id,
            OrderCode = order.OrderCode,
            ReceiverName = order.ReceiverName,
            ReceiverPhone = order.ReceiverPhone,
            Province = order.Province,
            District = order.District,
            Ward = order.Ward,
            AddressLine = order.AddressLine,
            Subtotal = order.Subtotal,
            ShippingFee = order.ShippingFee,
            DiscountAmount = order.DiscountAmount,
            TotalAmount = order.TotalAmount,
            OrderStatus = OrderStatusToString(order.OrderStatus),
            PaymentStatus = PaymentStatusToString(order.PaymentStatus),
            ExpiresAt = AsUtc(order.ExpiresAt),
            PaidAt = AsUtc(order.PaidAt),
            CreatedAt = AsUtc(order.CreatedAt),
            UpdatedAt = AsUtc(order.UpdatedAt),
            Items = order.OrderItems
                .OrderBy(i => i.BookId)
                .Select(i => new OrderItemDto
                {
                    Id = i.Id,
                    BookId = i.BookId,
                    BookTitleSnapshot = i.BookTitleSnapshot,
                    UnitPrice = i.UnitPrice,
                    Quantity = i.Quantity,
                    LineTotal = i.LineTotal
                })
                .ToList(),
            Payment = new PaymentSummaryDto
            {
                PaymentId = payment.Id,
                Method = PaymentMethodToString(payment.Method),
                Amount = payment.Amount,
                Status = PaymentStatusToString(payment.Status),
                RequiresReview = payment.RequiresReview,
                PaidAt = AsUtc(payment.PaidAt),
                TxnRef = payment.Method == PaymentMethod.Vnpay ? transaction?.TxnRef : null,
                ExpiredAt = payment.Method == PaymentMethod.Vnpay ? AsUtc(transaction?.ExpiredAt) : null
            }
        };
    }

    private static DateTime AsUtc(DateTime value) =>
        value.Kind == DateTimeKind.Utc ? value : DateTime.SpecifyKind(value, DateTimeKind.Utc);

    private static DateTime? AsUtc(DateTime? value) =>
        value.HasValue ? AsUtc(value.Value) : null;

    private static string OrderStatusToString(OrderStatus status) => status switch
    {
        OrderStatus.PendingPayment => "PENDING_PAYMENT",
        OrderStatus.Confirmed => "CONFIRMED",
        OrderStatus.Processing => "PROCESSING",
        OrderStatus.Shipping => "SHIPPING",
        OrderStatus.Completed => "COMPLETED",
        OrderStatus.Cancelled => "CANCELLED",
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, null)
    };

    private static string PaymentStatusToString(PaymentStatus status) => status switch
    {
        PaymentStatus.Pending => "PENDING",
        PaymentStatus.Paid => "PAID",
        PaymentStatus.Failed => "FAILED",
        PaymentStatus.Cancelled => "CANCELLED",
        PaymentStatus.Expired => "EXPIRED",
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, null)
    };

    private static string PaymentMethodToString(PaymentMethod method) => method switch
    {
        PaymentMethod.Vnpay => "VNPAY",
        PaymentMethod.Cod => "COD",
        _ => throw new ArgumentOutOfRangeException(nameof(method), method, null)
    };

    private static async Task SafeRollbackAsync(IDbContextTransaction transaction)
    {
        try
        {
            await transaction.RollbackAsync(CancellationToken.None);
        }
        catch
        {
            // Preserve the original exception that triggered the rollback.
        }
    }

    private static bool IsUniqueConstraintViolation(DbUpdateException ex, string expectedConstraintName)
    {
        return ex.InnerException is SqlException sqlEx &&
               (sqlEx.Number == 2601 || sqlEx.Number == 2627) &&
               sqlEx.Message.Contains(expectedConstraintName, StringComparison.OrdinalIgnoreCase);
    }
}
