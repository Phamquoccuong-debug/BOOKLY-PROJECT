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
      <main className="flex-1 w-full bg-[#F8F8F5] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="border border-[#D4D1C7] bg-white p-10 animate-pulse h-40" />
        </div>
      </main>
    )
  }

  if (!isStaffOrAdmin) {
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-16">
        <div className="max-w-xl mx-auto px-4">
          <div className="border-[1.5px] border-[#111111] bg-white p-8 space-y-4">
            <p className="font-mono text-xs font-bold uppercase text-[#D9381E]">403 / QUẢN TRỊ</p>
            <h1 className="text-2xl font-black uppercase text-[#111111]">
              Yêu cầu quyền Staff hoặc Admin
            </h1>
            <p className="text-sm text-[#555550]">
              Trang quản lý đơn hàng chỉ dành cho nhân viên (Staff) và quản trị viên (Admin).
            </p>
            <a
              href="#/discover"
              className="inline-block px-5 py-2.5 bg-[#111111] text-white font-mono text-xs font-bold uppercase"
            >
              Về trang chủ
            </a>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="flex-1 w-full bg-[#F8F8F5] py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="pb-5 border-b-[1.5px] border-[#111111] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#555550]">
              ADMIN / QUẢN LÝ ĐƠN HÀNG
            </p>
            <h1 className="text-3xl sm:text-4xl font-black uppercase text-[#111111] tracking-tight">
              Điều phối đơn hàng
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="#/admin/settings"
              className="px-4 py-2 border border-[#111111] bg-white hover:bg-[#111111] hover:text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors"
            >
              Cấu hình phí ship
            </a>
            <button
              type="button"
              onClick={() => void loadOrders()}
              disabled={loading}
              className="px-4 py-2 bg-[#111111] hover:bg-[#D9381E] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-45 cursor-pointer"
            >
              Làm mới
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <section className="bg-white border border-[#111111] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-center">
          <input
            id="admin-order-search"
            name="search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Mã đơn, người nhận, SĐT..."
            aria-label="Tìm đơn hàng"
            className="lg:col-span-2 px-3 py-2 text-xs bg-[#F8F8F5] border border-[#111111] rounded-none focus:outline-hidden focus:bg-white"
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
            className="px-3 py-2 text-xs bg-white border border-[#111111] rounded-none"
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
            className="px-3 py-2 text-xs bg-white border border-[#111111] rounded-none"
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
            className="px-3 py-2 text-xs bg-white border border-[#111111] rounded-none"
          >
            <option value="">COD &amp; VNPAY</option>
            <option value="COD">COD</option>
            <option value="VNPAY">VNPAY</option>
          </select>

          <label htmlFor="admin-only-review" className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer select-none">
            <input
              id="admin-only-review"
              name="requiresReview"
              type="checkbox"
              checked={onlyReview}
              onChange={(e) => {
                setOnlyReview(e.target.checked)
                setPage(1)
              }}
              className="accent-[#D9381E]"
            />
            <span>Cần soát xét</span>
          </label>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Orders Table */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between font-mono text-xs text-[#555550] uppercase">
              <span>TỔNG CỘNG {totalCount} ĐƠN HÀNG</span>
              <span>TRANG {page} / {Math.max(1, totalPages)}</span>
            </div>

            {loading ? (
              <div className="border border-[#D4D1C7] bg-white p-6 space-y-3 animate-pulse">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-16 bg-[#ECEAE3]" />
                ))}
              </div>
            ) : error ? (
              <div role="alert" className="border-[1.5px] border-[#D9381E] bg-white p-6 space-y-3">
                <p className="text-sm font-bold text-[#D9381E]">{error}</p>
                <button
                  type="button"
                  onClick={() => void loadOrders()}
                  className="px-4 py-2 bg-[#111111] text-white font-mono text-xs font-bold uppercase cursor-pointer"
                >
                  Thử lại
                </button>
              </div>
            ) : orders.length === 0 ? (
              <div className="border border-[#111111] bg-white p-10 text-center text-sm text-[#555550]">
                Không tìm thấy đơn hàng nào khớp bộ lọc.
              </div>
            ) : (
              <div className="border-[1.5px] border-[#111111] bg-white divide-y divide-[#D4D1C7]">
                {orders.map((order) => {
                  const isSelected = selectedOrderId === order.id
                  return (
                    <button
                      key={order.id}
                      type="button"
                      onClick={() => void openDetail(order.id)}
                      className={`w-full text-left p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors cursor-pointer ${
                        isSelected ? 'bg-[#F0EFEA]' : 'bg-white hover:bg-[#F8F8F5]'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-bold text-[#111111]">
                            {order.orderCode}
                          </span>
                          <span className="px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase border border-[#111111]">
                            {getOrderStatusLabel(order.orderStatus)}
                          </span>
                          <span className="px-1.5 py-0.5 font-mono text-[10px] uppercase border border-[#D4D1C7] text-[#555550]">
                            {order.paymentMethod} • {getPaymentStatusLabel(order.paymentStatus)}
                          </span>
                          {order.requiresReview && (
                            <span className="px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase bg-[#D9381E] text-white">
                              SOÁT XÉT
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#555550] truncate">
                          {order.receiverName} ({order.receiverPhone}) • {formatDateTimeVi(order.createdAt)}
                        </p>
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <p className="font-mono text-sm font-bold text-[#111111] tabular-nums">
                          {formatPriceVnd(order.totalAmount)}
                        </p>
                        <p className="font-mono text-[10px] text-[#555550]">{order.totalItems} cuốn</p>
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
                  className="px-3.5 py-2 border border-[#111111] bg-white font-mono text-xs font-bold uppercase disabled:opacity-35 cursor-pointer"
                >
                  Trước
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3.5 py-2 border border-[#111111] bg-white font-mono text-xs font-bold uppercase disabled:opacity-35 cursor-pointer"
                >
                  Sau
                </button>
              </div>
            )}
          </div>

          {/* Right: Selected Order Detail & Fulfillment Transitions */}
          <aside className="lg:col-span-5 bg-white border-[1.5px] border-[#111111] sticky top-24">
            <div className="px-5 py-3.5 border-b border-[#111111] bg-[#F0EFEA] font-mono text-xs font-bold uppercase tracking-[0.16em]">
              Chi tiết &amp; Xử lý trạng thái
            </div>

            {!selectedOrderId ? (
              <div className="p-8 text-center text-xs text-[#555550]">
                Chọn một đơn hàng ở danh sách bên trái để xem chi tiết và cập nhật trạng thái xử lý.
              </div>
            ) : detailLoading || !selectedOrder ? (
              <div className="p-8 animate-pulse space-y-3">
                <div className="h-5 w-40 bg-[#E6E4DC]" />
                <div className="h-24 bg-[#ECEAE3]" />
              </div>
            ) : (
              <div className="p-5 space-y-5">
                {actionFeedback && (
                  <div
                    role="status"
                    className={`border px-3.5 py-2.5 text-xs font-medium ${
                      actionFeedback.type === 'success'
                        ? 'bg-[#EEF5F1] border-[#1F4E3D] text-[#1F4E3D]'
                        : 'bg-[#FDF4F3] border-[#D9381E] text-[#D9381E]'
                    }`}
                  >
                    {actionFeedback.text}
                  </div>
                )}

                <div className="space-y-1 pb-4 border-b border-[#D4D1C7]">
                  <p className="font-mono text-base font-bold text-[#111111]">{selectedOrder.orderCode}</p>
                  <p className="text-xs text-[#555550]">
                    Trạng thái đơn: <strong className="text-[#111111]">{getOrderStatusLabel(selectedOrder.orderStatus)}</strong> •
                    Thanh toán: <strong className="text-[#111111]">{getPaymentStatusLabel(selectedOrder.paymentStatus)}</strong>
                  </p>
                  <p className="text-xs text-[#555550]">
                    {getPaymentMethodLabel(selectedOrder.payment.method)}
                    {selectedOrder.payment.txnRef ? ` • ${selectedOrder.payment.txnRef}` : ''}
                  </p>
                  {selectedOrder.payment.requiresReview && (
                    <p className="text-xs font-bold text-[#D9381E] pt-1">
                      ⚠ Đơn VNPAY đã thanh toán và bị hủy — cần soát xét hoàn tiền.
                    </p>
                  )}
                </div>

                {/* Shipping Info */}
                <div className="text-xs space-y-1">
                  <p className="font-mono text-[10px] uppercase text-[#555550]">Giao tới</p>
                  <p className="font-bold text-[#111111]">
                    {selectedOrder.receiverName} — {selectedOrder.receiverPhone}
                  </p>
                  <p className="text-[#555550]">
                    {selectedOrder.addressLine}, {selectedOrder.ward}, {selectedOrder.district}, {selectedOrder.province}
                  </p>
                </div>

                {/* Items */}
                <div className="border-t border-[#D4D1C7] pt-3 space-y-2">
                  <p className="font-mono text-[10px] uppercase text-[#555550]">Sản phẩm</p>
                  <ul className="divide-y divide-[#ECEAE3] text-xs">
                    {selectedOrder.items.map((item) => (
                      <li key={item.id} className="py-1.5 flex justify-between gap-2">
                        <span className="truncate">
                          {item.bookTitleSnapshot} <strong className="font-mono">×{item.quantity}</strong>
                        </span>
                        <span className="font-mono font-bold shrink-0 tabular-nums">
                          {formatPriceVnd(item.lineTotal)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2 border-t border-[#111111] flex justify-between font-mono text-xs font-bold">
                    <span>TỔNG (GỒM SHIP {formatPriceVnd(selectedOrder.shippingFee)})</span>
                    <span className="tabular-nums">{formatPriceVnd(selectedOrder.totalAmount)}</span>
                  </div>
                </div>

                {/* State Machine Action Controls */}
                <div className="pt-3 border-t border-[#D4D1C7] space-y-2.5">
                  <p className="font-mono text-[10px] uppercase text-[#555550]">
                    Chuyển trạng thái hợp lệ
                  </p>

                  {selectedOrder.orderStatus === 'CONFIRMED' && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleTransition('PROCESSING')}
                      className="w-full py-2.5 bg-[#111111] hover:bg-[#1F4E3D] text-white font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-45 cursor-pointer transition-colors"
                    >
                      Chuyển Đang xử lý (PROCESSING)
                    </button>
                  )}

                  {selectedOrder.orderStatus === 'PROCESSING' && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleTransition('SHIPPING')}
                      className="w-full py-2.5 bg-[#111111] hover:bg-[#1F4E3D] text-white font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-45 cursor-pointer transition-colors"
                    >
                      Xuất kho &amp; Giao hàng (SHIPPING)
                    </button>
                  )}

                  {selectedOrder.orderStatus === 'SHIPPING' && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleTransition('COMPLETED')}
                      className="w-full py-2.5 bg-[#1F4E3D] hover:bg-[#111111] text-white font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-45 cursor-pointer transition-colors"
                    >
                      Xác nhận Hoàn tất (COMPLETED)
                    </button>
                  )}

                  {(selectedOrder.orderStatus === 'PENDING_PAYMENT' ||
                    selectedOrder.orderStatus === 'CONFIRMED' ||
                    selectedOrder.orderStatus === 'PROCESSING') && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleTransition('CANCELLED')}
                      className="w-full py-2.5 border border-[#D9381E] text-[#D9381E] hover:bg-[#D9381E] hover:text-white font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-45 cursor-pointer transition-colors"
                    >
                      Hủy đơn &amp; Giải phóng tồn kho (CANCELLED)
                    </button>
                  )}

                  {(selectedOrder.orderStatus === 'COMPLETED' ||
                    selectedOrder.orderStatus === 'CANCELLED') && (
                    <p className="text-xs text-[#555550] font-mono">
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
