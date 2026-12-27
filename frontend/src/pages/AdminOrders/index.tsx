import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../context/useAuth'
import { formatPriceVnd } from '../../services/bookService'
import {
  formatDateTimeVi,
  getAdminOrderDetail,
  getAdminOrders,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
  updateAdminOrderStatus,
} from '../../services/orderService'
import type {
  AdminTargetOrderStatus,
  OrderDetailDto,
  OrderStatus,
  OrderSummaryDto,
  PaymentMethod,
  PaymentStatus,
} from '../../types/order'

function getOrderBadgeClass(status: OrderStatus): string {
  switch (status) {
    case 'COMPLETED':
      return 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]'
    case 'CANCELLED':
      return 'bg-[#FFF0ED] text-[#B83A2E] border-[#F65D4E]/40'
    case 'SHIPPING':
      return 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
    case 'PROCESSING':
    case 'CONFIRMED':
      return 'bg-[#FEFCE8] text-[#854D0E] border-[#FDE047]'
    default:
      return 'bg-[#FAF7F2] text-[#666666] border-[#E8E1D8]'
  }
}

export function AdminOrdersPage() {
  const { user, status: authStatus } = useAuth()
  const isStaffOrAdmin =
    authStatus === 'authenticated' && (user?.role === 'Admin' || user?.role === 'Staff')

  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [orderStatus, setOrderStatus] = useState<OrderStatus | ''>('')
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | ''>('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>('')
  const [onlyReview, setOnlyReview] = useState(false)
  const [page, setPage] = useState(1)

  const [orders, setOrders] = useState<OrderSummaryDto[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null)
  const [selectedOrder, setSelectedOrder] = useState<OrderDetailDto | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await getAdminOrders({
      search: debouncedSearch || undefined,
      orderStatus: orderStatus || undefined,
      paymentStatus: paymentStatus || undefined,
      paymentMethod: paymentMethod || undefined,
      requiresReview: onlyReview ? true : undefined,
      page,
      pageSize: 12,
    })

    if (res.ok) {
      setOrders(res.data.items)
      setTotalCount(res.data.totalCount)
      setTotalPages(res.data.totalPages)
    } else {
      setError(res.message)
    }
    setLoading(false)
  }, [debouncedSearch, orderStatus, paymentStatus, paymentMethod, onlyReview, page])

  useEffect(() => {
    if (!isStaffOrAdmin) return
    let active = true
    void Promise.resolve().then(() => {
      if (active) void loadOrders()
    })
    return () => {
      active = false
    }
  }, [isStaffOrAdmin, loadOrders])

  const openDetail = useCallback(async (id: number) => {
    setSelectedOrderId(id)
    setDetailLoading(true)
    setActionFeedback(null)
    const res = await getAdminOrderDetail(id)
    if (res.ok) {
      setSelectedOrder(res.data)
    } else {
      setActionFeedback({ type: 'error', text: res.message })
    }
    setDetailLoading(false)
  }, [])

  const handleTransition = async (target: AdminTargetOrderStatus) => {
    if (!selectedOrder || updatingStatus) return
    setUpdatingStatus(true)
    setActionFeedback(null)
    try {
      const res = await updateAdminOrderStatus(selectedOrder.id, target)
      if (res.ok) {
        setSelectedOrder(res.data)
        setActionFeedback({
          type: 'success',
          text: `Đã chuyển đơn ${res.data.orderCode} sang trạng thái ${getOrderStatusLabel(res.data.orderStatus)}.`,
        })
        await loadOrders()
      } else {
        setActionFeedback({ type: 'error', text: res.message })
      }
    } finally {
      setUpdatingStatus(false)
    }
  }

  if (authStatus === 'loading') {
    return (
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <div className="max-w-7xl mx-auto rounded-xl border border-[#E8E1D8] bg-white p-10 animate-pulse h-40" />
      </main>
    )
  }

  if (!isStaffOrAdmin) {
    return (
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <div className="max-w-xl mx-auto mt-8 rounded-xl border border-[#E8E1D8] bg-white p-8 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B83A2E]">
            Yêu cầu quyền quản trị
          </p>
          <h1 className="text-2xl font-bold text-[#1E1E1E]">
            Yêu cầu quyền Nhân viên hoặc Quản trị viên
          </h1>
          <p className="text-sm text-[#666666]">
            Trang quản lý đơn hàng chỉ dành cho nhân viên (Staff) và quản trị viên (Admin).
          </p>
          <a
            href="#/login?redirect=%23%2Fadmin%2Forders"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] text-white text-sm font-semibold"
          >
            Đăng nhập
          </a>
        </div>
      </main>
    )
  }

  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B83A2E]">
              Vận hành &amp; Bán hàng
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1E1E1E]">
              Quản lý đơn hàng
            </h1>
            <p className="text-sm text-[#666666]">
              Theo dõi, lọc và cập nhật trạng thái xử lý cho từng đơn đặt sách.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadOrders()}
            disabled={loading}
            className="self-start sm:self-auto px-4 py-2.5 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] text-white text-xs font-semibold transition-colors disabled:opacity-45 cursor-pointer"
          >
            Làm mới danh sách
          </button>
        </div>

        {/* Filter Bar */}
        <section className="rounded-xl bg-white border border-[#E8E1D8] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-center shadow-xs">
          <input
            id="admin-order-search"
            name="search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Mã đơn, người nhận, SĐT..."
            aria-label="Tìm đơn hàng"
            className="lg:col-span-2 px-3.5 py-2.5 text-xs bg-[#FAF7F2] border border-[#E8E1D8] rounded-xl focus:outline-hidden focus:bg-white focus:border-[#F65D4E]"
          />

          <select
            id="admin-order-status"
            name="orderStatus"
            value={orderStatus}
            onChange={(e) => {
              setOrderStatus(e.target.value as OrderStatus | '')
              setPage(1)
            }}
            aria-label="Lọc trạng thái đơn hàng"
            className="px-3 py-2.5 text-xs bg-[#FAF7F2] border border-[#E8E1D8] rounded-xl"
          >
            <option value="">Tất cả trạng thái đơn</option>
            <option value="PENDING_PAYMENT">Chờ thanh toán</option>
            <option value="CONFIRMED">Đã xác nhận</option>
            <option value="PROCESSING">Đang xử lý</option>
            <option value="SHIPPING">Đang giao hàng</option>
            <option value="COMPLETED">Hoàn tất</option>
            <option value="CANCELLED">Đã hủy</option>
          </select>

          <select
            id="admin-payment-status"
            name="paymentStatus"
            value={paymentStatus}
            onChange={(e) => {
              setPaymentStatus(e.target.value as PaymentStatus | '')
              setPage(1)
            }}
            aria-label="Lọc trạng thái thanh toán"
            className="px-3 py-2.5 text-xs bg-[#FAF7F2] border border-[#E8E1D8] rounded-xl"
          >
            <option value="">Tất cả trạng thái TT</option>
            <option value="PENDING">Chưa thanh toán</option>
            <option value="PAID">Đã thanh toán</option>
            <option value="FAILED">Thất bại</option>
            <option value="CANCELLED">Đã hủy</option>
            <option value="EXPIRED">Hết hạn</option>
          </select>

          <select
            id="admin-payment-method"
            name="paymentMethod"
            value={paymentMethod}
            onChange={(e) => {
              setPaymentMethod(e.target.value as PaymentMethod | '')
              setPage(1)
            }}
            aria-label="Lọc phương thức thanh toán"
            className="px-3 py-2.5 text-xs bg-[#FAF7F2] border border-[#E8E1D8] rounded-xl"
          >
            <option value="">COD &amp; VNPAY</option>
            <option value="COD">COD</option>
            <option value="VNPAY">VNPAY</option>
          </select>

          <label
            htmlFor="admin-only-review"
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E1E1E] cursor-pointer select-none px-1"
          >
            <input
              id="admin-only-review"
              name="requiresReview"
              type="checkbox"
              checked={onlyReview}
              onChange={(e) => {
                setOnlyReview(e.target.checked)
                setPage(1)
              }}
              className="accent-[#F65D4E]"
            />
            <span>Cần soát xét</span>
          </label>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Orders List */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between text-xs text-[#666666] font-medium px-1">
              <span>Tổng cộng <strong className="text-[#1E1E1E]">{totalCount}</strong> đơn hàng</span>
              <span>Trang {page} / {Math.max(1, totalPages)}</span>
            </div>

            {loading ? (
              <div className="rounded-xl border border-[#E8E1D8] bg-white p-6 space-y-3 animate-pulse">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-16 rounded-lg bg-[#FAF7F2]" />
                ))}
              </div>
            ) : error ? (
              <div role="alert" className="rounded-xl border border-[#F65D4E]/40 bg-[#FFF0ED] p-6 space-y-3">
                <p className="text-sm font-semibold text-[#B83A2E]">{error}</p>
                <button
                  type="button"
                  onClick={() => void loadOrders()}
                  className="px-4 py-2 rounded-xl bg-[#F65D4E] text-white text-xs font-semibold cursor-pointer"
                >
                  Thử lại
                </button>
              </div>
            ) : orders.length === 0 ? (
              <div className="rounded-xl border border-[#E8E1D8] bg-white p-10 text-center text-sm text-[#666666]">
                Không tìm thấy đơn hàng nào khớp bộ lọc.
              </div>
            ) : (
              <div className="rounded-xl border border-[#E8E1D8] bg-white divide-y divide-[#E8E1D8] overflow-hidden shadow-xs">
                {orders.map((order) => {
                  const isSelected = selectedOrderId === order.id
                  return (
                    <button
                      key={order.id}
                      type="button"
                      onClick={() => void openDetail(order.id)}
                      className={`w-full text-left p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors cursor-pointer ${
                        isSelected ? 'bg-[#FFF0ED]/70' : 'bg-white hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-bold text-[#1E1E1E]">
                            {order.orderCode}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getOrderBadgeClass(order.orderStatus)}`}
                          >
                            {getOrderStatusLabel(order.orderStatus)}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] border border-[#E8E1D8] bg-[#FAF7F2] text-[#666666]">
                            {order.paymentMethod} • {getPaymentStatusLabel(order.paymentStatus)}
                          </span>
                          {order.requiresReview && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#F65D4E] text-white">
                              Soát xét
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#666666] truncate">
                          {order.receiverName} ({order.receiverPhone}) • {formatDateTimeVi(order.createdAt)}
                        </p>
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <p className="text-sm font-bold text-[#B83A2E] tabular-nums">
                          {formatPriceVnd(order.totalAmount)}
                        </p>
                        <p className="text-[11px] text-[#666666]">{order.totalItems} cuốn</p>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-3.5 py-2 rounded-xl border border-[#E8E1D8] bg-white text-xs font-semibold text-[#1E1E1E] disabled:opacity-40 cursor-pointer"
                >
                  Trước
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3.5 py-2 rounded-xl border border-[#E8E1D8] bg-white text-xs font-semibold text-[#1E1E1E] disabled:opacity-40 cursor-pointer"
                >
                  Sau
                </button>
              </div>
            )}
          </div>

          {/* Right: Selected Order Detail & Fulfillment Transitions */}
          <aside className="lg:col-span-5 rounded-xl bg-white border border-[#E8E1D8] overflow-hidden shadow-xs sticky top-20">
            <div className="px-5 py-3.5 border-b border-[#E8E1D8] bg-[#FAF7F2] text-xs font-bold uppercase tracking-wider text-[#B83A2E]">
              Chi tiết &amp; Xử lý trạng thái
            </div>

            {!selectedOrderId ? (
              <div className="p-8 text-center text-xs text-[#666666]">
                Chọn một đơn hàng ở danh sách bên trái để xem chi tiết và cập nhật trạng thái xử lý.
              </div>
            ) : detailLoading || !selectedOrder ? (
              <div className="p-8 animate-pulse space-y-3">
                <div className="h-5 w-40 bg-[#F6EDE0] rounded" />
                <div className="h-24 bg-[#FAF7F2] rounded" />
              </div>
            ) : (
              <div className="p-5 space-y-5">
                {actionFeedback && (
                  <div
                    role="status"
                    className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                      actionFeedback.type === 'success'
                        ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                        : 'bg-[#FFF0ED] border-[#F65D4E]/40 text-[#B83A2E]'
                    }`}
                  >
                    {actionFeedback.text}
                  </div>
                )}

                <div className="space-y-1 pb-4 border-b border-[#E8E1D8]">
                  <p className="font-mono text-base font-bold text-[#1E1E1E]">{selectedOrder.orderCode}</p>
                  <p className="text-xs text-[#666666]">
                    Trạng thái đơn:{' '}
                    <strong className="text-[#1E1E1E]">{getOrderStatusLabel(selectedOrder.orderStatus)}</strong> •
                    Thanh toán:{' '}
                    <strong className="text-[#1E1E1E]">{getPaymentStatusLabel(selectedOrder.paymentStatus)}</strong>
                  </p>
                  <p className="text-xs text-[#666666]">
                    {getPaymentMethodLabel(selectedOrder.payment.method)}
                    {selectedOrder.payment.txnRef ? ` • ${selectedOrder.payment.txnRef}` : ''}
                  </p>
                  {selectedOrder.payment.requiresReview && (
                    <p className="text-xs font-semibold text-[#B83A2E] pt-1">
                      ⚠ Đơn VNPAY đã thanh toán và bị hủy — cần soát xét hoàn tiền.
                    </p>
                  )}
                </div>

                {/* Shipping Info */}
                <div className="text-xs space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#666666]">
                    Thông tin giao hàng
                  </p>
                  <p className="font-semibold text-[#1E1E1E]">
                    {selectedOrder.receiverName} — {selectedOrder.receiverPhone}
                  </p>
                  <p className="text-[#666666]">
                    {selectedOrder.addressLine}, {selectedOrder.ward}, {selectedOrder.district}, {selectedOrder.province}
                  </p>
                </div>

                {/* Items */}
                <div className="border-t border-[#E8E1D8] pt-3 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#666666]">
                    Sản phẩm
                  </p>
                  <ul className="divide-y divide-[#F6EDE0] text-xs">
                    {selectedOrder.items.map((item) => (
                      <li key={item.id} className="py-1.5 flex justify-between gap-2">
                        <span className="truncate text-[#1E1E1E]">
                          {item.bookTitleSnapshot} <strong className="font-mono">×{item.quantity}</strong>
                        </span>
                        <span className="font-semibold shrink-0 tabular-nums text-[#1E1E1E]">
                          {formatPriceVnd(item.lineTotal)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2.5 border-t border-[#E8E1D8] flex justify-between text-xs font-bold text-[#1E1E1E]">
                    <span>Tổng cộng (gồm ship {formatPriceVnd(selectedOrder.shippingFee)})</span>
                    <span className="tabular-nums text-[#B83A2E]">{formatPriceVnd(selectedOrder.totalAmount)}</span>
                  </div>
                </div>

                {/* State Machine Action Controls */}
                <div className="pt-3 border-t border-[#E8E1D8] space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#666666]">
                    Cập nhật trạng thái đơn hàng
                  </p>

                  {selectedOrder.orderStatus === 'CONFIRMED' && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleTransition('PROCESSING')}
                      className="w-full py-2.5 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] text-white text-xs font-semibold disabled:opacity-45 cursor-pointer transition-colors"
                    >
                      Chuyển Đang xử lý
                    </button>
                  )}

                  {selectedOrder.orderStatus === 'PROCESSING' && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleTransition('SHIPPING')}
                      className="w-full py-2.5 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] text-white text-xs font-semibold disabled:opacity-45 cursor-pointer transition-colors"
                    >
                      Xuất kho &amp; Bắt đầu giao hàng
                    </button>
                  )}

                  {selectedOrder.orderStatus === 'SHIPPING' && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleTransition('COMPLETED')}
                      className="w-full py-2.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold disabled:opacity-45 cursor-pointer transition-colors"
                    >
                      Xác nhận Hoàn tất đơn hàng
                    </button>
                  )}

                  {(selectedOrder.orderStatus === 'PENDING_PAYMENT' ||
                    selectedOrder.orderStatus === 'CONFIRMED' ||
                    selectedOrder.orderStatus === 'PROCESSING') && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleTransition('CANCELLED')}
                      className="w-full py-2.5 rounded-xl border border-[#F65D4E] bg-[#FFF0ED] text-[#B83A2E] hover:bg-[#F65D4E] hover:text-white text-xs font-semibold disabled:opacity-45 cursor-pointer transition-colors"
                    >
                      Hủy đơn &amp; Hoàn trả tồn kho
                    </button>
                  )}

                  {(selectedOrder.orderStatus === 'COMPLETED' ||
                    selectedOrder.orderStatus === 'CANCELLED') && (
                    <p className="text-xs text-[#666666]">
                      Đơn hàng đã ở trạng thái kết thúc, không còn bước chuyển tiếp.
                    </p>
                  )}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </main>
  )
}
