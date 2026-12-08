import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../context/useAuth'
import { formatPriceVnd } from '../../services/bookService'
import {
  formatDateTimeVi,
  getMyOrders,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
} from '../../services/orderService'
import type { OrderStatus, OrderSummaryDto } from '../../types/order'

const STATUS_TABS: { value: OrderStatus | ''; label: string }[] = [
  { value: '', label: 'Tất cả' },
  { value: 'PENDING_PAYMENT', label: 'Chờ thanh toán' },
  { value: 'CONFIRMED', label: 'Đã xác nhận' },
  { value: 'PROCESSING', label: 'Đang xử lý' },
  { value: 'SHIPPING', label: 'Đang giao' },
  { value: 'COMPLETED', label: 'Hoàn tất' },
  { value: 'CANCELLED', label: 'Đã hủy' },
]

export function MyOrdersPage() {
  const { user, status: authStatus } = useAuth()
  const [statusFilter, setStatusFilter] = useState<OrderStatus | ''>('')
  const [page, setPage] = useState(1)
  const [orders, setOrders] = useState<OrderSummaryDto[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await getMyOrders({
      orderStatus: statusFilter || undefined,
      page,
      pageSize: 10,
    })
    if (res.ok) {
      setOrders(res.data.items)
      setTotalCount(res.data.totalCount)
      setTotalPages(res.data.totalPages)
    } else {
      setError(res.message)
    }
    setLoading(false)
  }, [statusFilter, page])

  useEffect(() => {
    if (authStatus !== 'authenticated' || user?.role !== 'Customer') return
    void loadOrders()
  }, [authStatus, user?.role, loadOrders])

  if (authStatus === 'loading') {
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="border border-[#D4D1C7] bg-white p-10 animate-pulse space-y-4">
            <div className="h-6 w-48 bg-[#E6E4DC]" />
            <div className="h-24 bg-[#ECEAE3]" />
          </div>
        </div>
      </main>
    )
  }

  if (authStatus === 'unauthenticated') {
    const loginHref = `#/login?redirect=${encodeURIComponent('#/orders')}`
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-16 sm:py-24">
        <div className="max-w-xl mx-auto px-4">
          <div className="border-[1.5px] border-[#111111] bg-white p-8 sm:p-10 space-y-5">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#D9381E]">
              YÊU CẦU ĐĂNG NHẬP
            </p>
            <h1 className="text-2xl sm:text-3xl font-black uppercase text-[#111111]">
              Đăng nhập để xem đơn hàng
            </h1>
            <p className="text-sm text-[#555550]">
              Theo dõi lịch sử mua hàng, trạng thái giao nhận và thanh toán của bạn tại BOOKLY.
            </p>
            <a
              href={loginHref}
              className="inline-block px-6 py-3 bg-[#111111] hover:bg-[#D9381E] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors"
            >
              Đăng nhập ngay
            </a>
          </div>
        </div>
      </main>
    )
  }

  if (user?.role !== 'Customer') {
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-16 sm:py-24">
        <div className="max-w-xl mx-auto px-4">
          <div className="border-[1.5px] border-[#111111] bg-white p-8 sm:p-10 space-y-5">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#D9381E]">
              403 / DÀNH CHO KHÁCH HÀNG
            </p>
            <h1 className="text-2xl font-black uppercase text-[#111111]">
              Trang này dành cho tài khoản khách hàng
            </h1>
            <a
              href="#/admin/orders"
              className="inline-block px-6 py-3 bg-[#111111] hover:bg-[#D9381E] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors"
            >
              Đi tới Quản trị đơn hàng &rarr;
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
              ORDERS / LỊCH SỬ MUA HÀNG
            </p>
            <h1 className="text-3xl sm:text-4xl font-black uppercase text-[#111111] tracking-tight">
              Đơn hàng của tôi
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-[#555550] tabular-nums">
              {totalCount} ĐƠN HÀNG
            </span>
            <button
              type="button"
              onClick={() => void loadOrders()}
              disabled={loading}
              className="px-4 py-2 border border-[#111111] bg-white hover:bg-[#111111] hover:text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-45 cursor-pointer"
            >
              Làm mới
            </button>
          </div>
        </div>

        {/* Status Filter Strip */}
        <div className="flex items-center gap-2 flex-wrap">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value
            return (
              <button
                key={tab.value || 'ALL'}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.value)
                  setPage(1)
                }}
                className={`px-3.5 py-2 font-mono text-xs font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#111111] border-[#111111] text-[#F8F8F5]'
                    : 'bg-white border-[#D4D1C7] text-[#111111] hover:border-[#111111]'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        {loading ? (
          <div className="border border-[#D4D1C7] bg-white p-6 space-y-4 animate-pulse">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="h-24 bg-[#ECEAE3]" />
            ))}
          </div>
        ) : error ? (
          <div role="alert" className="border-[1.5px] border-[#D9381E] bg-white p-8 space-y-4">
            <h2 className="text-base font-black uppercase text-[#111111]">Không thể tải đơn hàng</h2>
            <p className="text-sm text-[#555550]">{error}</p>
            <button
              type="button"
              onClick={() => void loadOrders()}
              className="px-5 py-2.5 bg-[#111111] hover:bg-[#D9381E] text-white font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        ) : orders.length === 0 ? (
          <div className="border border-[#111111] bg-white p-12 text-center space-y-4">
            <h2 className="text-xl font-black uppercase text-[#111111]">Chưa có đơn hàng nào</h2>
            <p className="text-sm text-[#555550]">
              {statusFilter
                ? 'Không có đơn hàng nào ở trạng thái đã chọn.'
                : 'Bạn chưa đặt đơn hàng nào tại BOOKLY.'}
            </p>
            <a
              href="#/books"
              className="inline-block px-6 py-3 bg-[#D9381E] hover:bg-[#111111] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors"
            >
              Khám phá sách
            </a>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const isPendingPay = order.orderStatus === 'PENDING_PAYMENT'
              const isCancelled = order.orderStatus === 'CANCELLED'
              return (
                <article
                  key={order.id}
                  className="bg-white border-[1.5px] border-[#111111] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5"
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <a
                        href={`#/orders/${order.id}`}
                        className="font-mono text-sm sm:text-base font-bold text-[#111111] hover:text-[#D9381E] transition-colors"
                      >
                        {order.orderCode}
                      </a>
                      <span
                        className={`px-2 py-0.5 font-mono text-[10px] font-bold uppercase border ${
                          isPendingPay
                            ? 'bg-[#D9381E] border-[#D9381E] text-white'
                            : isCancelled
                              ? 'border-[#D9381E] text-[#D9381E] bg-[#FDF4F3]'
                              : order.orderStatus === 'COMPLETED'
                                ? 'border-[#1F4E3D] text-[#1F4E3D] bg-[#EEF5F1]'
                                : 'border-[#111111] text-[#111111] bg-[#F0EFEA]'
                        }`}
                      >
                        {getOrderStatusLabel(order.orderStatus)}
                      </span>
                      <span className="px-2 py-0.5 font-mono text-[10px] font-semibold uppercase border border-[#D4D1C7] text-[#555550]">
                        {getPaymentStatusLabel(order.paymentStatus)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#555550]">
                      <span>Ngày đặt: <strong className="text-[#111111]">{formatDateTimeVi(order.createdAt)}</strong></span>
                      <span>Phương thức: <strong className="text-[#111111]">{getPaymentMethodLabel(order.paymentMethod)}</strong></span>
                      <span className="font-mono tabular-nums">{order.totalItems} cuốn</span>
                    </div>

                    {isPendingPay && order.expiresAt && (
                      <p className="font-mono text-[11px] text-[#D9381E] font-semibold">
                        Hạn thanh toán: {formatDateTimeVi(order.expiresAt)}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-5 pt-4 md:pt-0 border-t md:border-t-0 border-[#D4D1C7] shrink-0">
                    <div className="text-left md:text-right">
                      <p className="font-mono text-[10px] uppercase text-[#555550]">Tổng tiền</p>
                      <p className="font-mono text-lg font-bold text-[#111111] tabular-nums">
                        {formatPriceVnd(order.totalAmount)}
                      </p>
                    </div>
                    <a
                      href={`#/orders/${order.id}`}
                      className={`px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider transition-colors ${
                        isPendingPay
                          ? 'bg-[#D9381E] hover:bg-[#111111] text-white'
                          : 'border border-[#111111] bg-white hover:bg-[#111111] hover:text-white text-[#111111]'
                      }`}
                    >
                      {isPendingPay ? 'Thanh toán' : 'Chi tiết'} &rarr;
                    </a>
                  </div>
                </article>
              )
            })}

            {totalPages > 1 && (
              <nav aria-label="Phân trang đơn hàng" className="pt-4 flex items-center justify-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-3.5 py-2 border border-[#111111] bg-white font-mono text-xs font-bold uppercase disabled:opacity-35 cursor-pointer"
                >
                  Trước
                </button>
                <span className="px-3 font-mono text-xs font-bold">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3.5 py-2 border border-[#111111] bg-white font-mono text-xs font-bold uppercase disabled:opacity-35 cursor-pointer"
                >
                  Sau
                </button>
              </nav>
            )}
          </div>
        )}
      </div>
    </main>
  )
}
