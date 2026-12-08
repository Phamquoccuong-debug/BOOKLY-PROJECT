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
/// Service implementation for Order Domain operations.
/// Step 4.4.3C implements atomic CheckoutAsync with parent-first Cart locking,
/// BookId-ordered Inventory reservation, ORDER_RESERVE audit logging, and safe rollback.
/// Remaining read/lifecycle/expiration methods are deferred to Step 4.4.3D.
/// </summary>
public partial class OrderService : IOrderService
{
    private const string StatusActive = "ACTIVE";
    private const string ReasonOrderReserve = "ORDER_RESERVE";
    private const string GatewayVnpay = "VNPAY";
    private const string OrderCodeUniqueConstraint = "UQ_Orders_OrderCode";
    private const string TxnRefUniqueConstraint = "UQ_PaymentTransactions_TxnRef";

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

                const long discountAmount = 0L;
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
                    PromotionId = null,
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

                // Step 8: Clear CartItems and refresh Cart.UpdatedAt ONLY AFTER all reservations and logs succeed.
                await _context.CartItems
                    .Where(ci => ci.CartId == cartId.Value)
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

    // ── Deferred Methods (Step 4.4.3D) ──────────────────────────────────────

    public Task<PagedResultDto<OrderSummaryDto>> GetMyOrdersAsync(
        int customerUserId,
        OrderQueryParams query,
        CancellationToken cancellationToken = default)
    {
        // Sẽ triển khai ở Step 4.4.3D.
        throw new NotImplementedException("GetMyOrdersAsync sẽ triển khai ở Step 4.4.3D.");
    }

    public Task<OrderDetailDto> GetMyOrderDetailAsync(
        int customerUserId,
        long orderId,
        CancellationToken cancellationToken = default)
    {
        // Sẽ triển khai ở Step 4.4.3D.
        throw new NotImplementedException("GetMyOrderDetailAsync sẽ triển khai ở Step 4.4.3D.");
    }

    public Task<OrderDetailDto> CancelOrderAsync(
        int customerUserId,
        long orderId,
        CancellationToken cancellationToken = default)
    {
        // Sẽ triển khai ở Step 4.4.3D.
        throw new NotImplementedException("CancelOrderAsync sẽ triển khai ở Step 4.4.3D.");
    }

    public Task<OrderDetailDto> MockVnpayCallbackAsync(
        int customerUserId,
        long orderId,
        MockVnpayCallbackDto dto,
        CancellationToken cancellationToken = default)
    {
        // Sẽ triển khai ở Step 4.4.3D.
        throw new NotImplementedException("MockVnpayCallbackAsync sẽ triển khai ở Step 4.4.3D.");
    }

    public Task<int> ExpirePendingOrdersAsync(CancellationToken cancellationToken = default)
    {
        // Sẽ triển khai ở Step 4.4.3D.
        throw new NotImplementedException("ExpirePendingOrdersAsync sẽ triển khai ở Step 4.4.3D.");
    }

    public Task<bool> ExpireOrderIfNeededAsync(
        long orderId,
        CancellationToken cancellationToken = default)
    {
        // Sẽ triển khai ở Step 4.4.3D.
        throw new NotImplementedException("ExpireOrderIfNeededAsync sẽ triển khai ở Step 4.4.3D.");
    }

    public Task<PagedResultDto<OrderSummaryDto>> GetOrdersAsync(
        AdminOrderQueryParams query,
        CancellationToken cancellationToken = default)
    {
        // Sẽ triển khai ở Step 4.4.3D.
        throw new NotImplementedException("GetOrdersAsync sẽ triển khai ở Step 4.4.3D.");
    }

    public Task<OrderDetailDto> GetOrderDetailAsync(
        long orderId,
        CancellationToken cancellationToken = default)
    {
        // Sẽ triển khai ở Step 4.4.3D.
        throw new NotImplementedException("GetOrderDetailAsync sẽ triển khai ở Step 4.4.3D.");
    }

    public Task<OrderDetailDto> UpdateOrderStatusAsync(
        long orderId,
        UpdateOrderStatusDto dto,
        int actorUserId,
        CancellationToken cancellationToken = default)
    {
        // Sẽ triển khai ở Step 4.4.3D.
        throw new NotImplementedException("UpdateOrderStatusAsync sẽ triển khai ở Step 4.4.3D.");
    }

    // ── Private Helpers ─────────────────────────────────────────────────────

    private sealed record PreparedOrderItem(
        int BookId,
        string BookTitleSnapshot,
        long UnitPrice,
        int Quantity,
        long LineTotal);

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
            ExpiresAt = order.ExpiresAt,
            PaidAt = order.PaidAt,
            CreatedAt = order.CreatedAt,
            UpdatedAt = order.UpdatedAt,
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
                PaidAt = payment.PaidAt,
                TxnRef = transaction?.TxnRef,
                ExpiredAt = transaction?.ExpiredAt
            }
        };
    }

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
