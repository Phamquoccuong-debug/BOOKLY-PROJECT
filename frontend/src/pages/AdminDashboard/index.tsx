import { useCallback, useEffect, useState } from 'react'
import { resolveMediaUrl } from '../../config/api'
import { useAuth } from '../../context/useAuth'
import { formatPriceVnd } from '../../services/bookService'
import {
  getAdminDashboard,
  type AdminDashboardData,
} from '../../services/dashboardService'
import {
  formatDateTimeVi,
  getOrderStatusLabel,
  getPaymentStatusLabel,
} from '../../services/orderService'
import type { OrderStatus, PaymentStatus } from '../../types/order'

const PERIOD_OPTIONS: Array<{ days: number; label: string }> = [
  { days: 7, label: '7 ngày' },
  { days: 30, label: '30 ngày' },
  { days: 90, label: '90 ngày' },
  { days: 0, label: 'Toàn thời gian' },
]

function formatCompactVnd(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toFixed(1).replace(/\.0$/, '')} tỷ`
  }
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')} tr`
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}k`
  }
  return `${amount}đ`
}

function getStatusBarColor(status: string): string {
  switch (status) {
    case 'COMPLETED':
      return 'bg-[#15803D]'
    case 'SHIPPING':
      return 'bg-[#2563EB]'
    case 'PROCESSING':
    case 'CONFIRMED':
      return 'bg-[#D97706]'
    case 'CANCELLED':
      return 'bg-[#B83A2E]'
    default:
      return 'bg-[#9CA3AF]'
  }
}

function getStatusBadgeClass(status: string): string {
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

export function AdminDashboardPage() {
  const { user, status: authStatus } = useAuth()
  const isStaffOrAdmin =
    authStatus === 'authenticated' &&
    (user?.role === 'Admin' || user?.role === 'Staff')

  const [days, setDays] = useState<number>(30)
  const [data, setData] = useState<AdminDashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [hoveredDate, setHoveredDate] = useState<string | null>(null)

  const loadDashboard = useCallback(async (selectedDays: number) => {
    setLoading(true)
    setError(null)
    try {
      const res = await getAdminDashboard(selectedDays)
      setData(res)
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Không thể tải dữ liệu thống kê tổng quan.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isStaffOrAdmin) return
    let active = true
    void Promise.resolve().then(() => {
      if (active) void loadDashboard(days)
    })
    return () => {
      active = false
    }
  }, [isStaffOrAdmin, days, loadDashboard])

  if (authStatus === 'loading') {
    return (
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <div className="max-w-7xl mx-auto rounded-xl border border-[#E8E1D8] bg-white p-10 animate-pulse h-48" />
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
            Không có quyền truy cập trang tổng quan
          </h1>
          <a
            href="#/login?redirect=%23%2Fadmin%2Fdashboard"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] text-white text-sm font-semibold"
          >
            Đăng nhập tài khoản quản trị
          </a>
        </div>
      </main>
    )
  }

  const periodLabel =
    PERIOD_OPTIONS.find((p) => p.days === days)?.label ?? `${days} ngày`

  const maxDailyRevenue = data
    ? Math.max(...data.revenueSeries.map((pt) => pt.revenue), 0)
    : 0
  const totalStatusCount = data
    ? data.statusBreakdown.reduce((sum, s) => sum + s.count, 0)
    : 0
  const activeBarPoint =
    data?.revenueSeries.find((p) => p.date === hoveredDate) ?? null

  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header & Period Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B83A2E]">
              Báo cáo kinh doanh BooKory
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1E1E1E]">
              Tổng quan Doanh thu &amp; Sách bán chạy
            </h1>
            <p className="text-sm text-[#666666]">
              Doanh thu tính trên các đơn hàng đã hoàn tất và thanh toán thành công.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center rounded-xl border border-[#E8E1D8] bg-white p-1 gap-1"
              role="group"
              aria-label="Chọn khoảng thời gian thống kê"
            >
              {PERIOD_OPTIONS.map((opt) => {
                const active = days === opt.days
                return (
                  <button
                    key={opt.days}
                    type="button"
                    onClick={() => setDays(opt.days)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#F65D4E] text-white'
                        : 'text-[#666666] hover:text-[#1E1E1E] hover:bg-[#FAF7F2]'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              onClick={() => void loadDashboard(days)}
              disabled={loading}
              className="px-4 py-2 rounded-xl border border-[#E8E1D8] bg-white hover:border-[#F65D4E] hover:text-[#B83A2E] text-xs font-semibold text-[#1E1E1E] disabled:opacity-50 cursor-pointer transition-colors"
            >
              {loading ? 'Đang tải...' : 'Làm mới'}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[#F65D4E]/40 bg-[#FFF0ED] p-5 flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-sm font-semibold text-[#B83A2E]">{error}</p>
            <button
              type="button"
              onClick={() => void loadDashboard(days)}
              className="px-4 py-2 rounded-xl bg-[#F65D4E] text-white text-xs font-semibold cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        )}

        {loading && !data ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-32 rounded-xl border border-[#E8E1D8] bg-white animate-pulse"
              />
            ))}
          </div>
        ) : data ? (
          <>
            {/* 4 KPI Summary Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="rounded-xl border border-[#E8E1D8] bg-white p-5 space-y-2 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#666666]">
                  Doanh thu ({periodLabel})
                </p>
                <p className="text-2xl font-bold text-[#F65D4E] tabular-nums">
                  {formatPriceVnd(data.summary.periodRevenue)}
                </p>
                <p className="text-xs text-[#666666]">
                  Lũy kế toàn thời gian:{' '}
                  <strong className="text-[#1E1E1E] tabular-nums">
                    {formatPriceVnd(data.summary.allTimeRevenue)}
                  </strong>
                </p>
              </div>

              <div className="rounded-xl border border-[#E8E1D8] bg-white p-5 space-y-2 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#666666]">
                  Đơn hoàn tất ({periodLabel})
                </p>
                <p className="text-2xl font-bold text-[#1E1E1E] tabular-nums">
                  {data.summary.completedOrders}
                  <span className="text-sm font-medium text-[#666666] ml-1.5">
                    / {data.summary.totalOrders} đơn
                  </span>
                </p>
                <p className="text-xs text-[#666666]">
                  Đang xử lý:{' '}
                  <strong className="text-[#D97706]">
                    {data.summary.pendingOrders}
                  </strong>{' '}
                  • Đã hủy:{' '}
                  <strong className="text-[#B83A2E]">
                    {data.summary.cancelledOrders}
                  </strong>
                </p>
              </div>

              <div className="rounded-xl border border-[#E8E1D8] bg-white p-5 space-y-2 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#666666]">
                  Số sách đã bán ({periodLabel})
                </p>
                <p className="text-2xl font-bold text-[#1E1E1E] tabular-nums">
                  {data.summary.totalBooksSold.toLocaleString('vi-VN')}
                  <span className="text-sm font-medium text-[#666666] ml-1.5">
                    cuốn
                  </span>
                </p>
                <p className="text-xs text-[#666666]">
                  Giá trị TB/đơn:{' '}
                  <strong className="text-[#1E1E1E] tabular-nums">
                    {formatPriceVnd(data.summary.averageOrderValue)}
                  </strong>
                </p>
              </div>

              <div className="rounded-xl border border-[#E8E1D8] bg-white p-5 space-y-2 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#666666]">
                  Danh mục &amp; Kho sách
                </p>
                <p className="text-2xl font-bold text-[#1E1E1E] tabular-nums">
                  {data.summary.activeBooksCount}
                  <span className="text-sm font-medium text-[#666666] ml-1.5">
                    đầu sách
                  </span>
                </p>
                <p className="text-xs text-[#666666]">
                  Sắp hết hàng:{' '}
                  <a
                    href="#/admin/inventory"
                    className={`font-bold hover:underline ${
                      data.summary.lowStockBooksCount > 0
                        ? 'text-[#B83A2E]'
                        : 'text-[#15803D]'
                    }`}
                  >
                    {data.summary.lowStockBooksCount} sách
                  </a>{' '}
                  • {data.summary.totalUsersCount} tài khoản
                </p>
              </div>
            </section>

            {/* Revenue Bar Chart + Order Status Breakdown */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-8 rounded-xl border border-[#E8E1D8] bg-white p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-[#1E1E1E]">
                      Biểu đồ doanh thu theo ngày
                    </h2>
                    <p className="text-xs text-[#666666] mt-0.5">
                      {days === 0 || days > 30
                        ? 'Hiển thị diễn biến 30 ngày gần nhất'
                        : `Hiển thị diễn biến ${data.revenueSeries.length} ngày gần nhất`}
                    </p>
                  </div>
                  <div className="text-right min-h-[34px]">
                    {activeBarPoint ? (
                      <div className="text-xs">
                        <span className="font-semibold text-[#1E1E1E]">
                          Ngày {activeBarPoint.label}:{' '}
                        </span>
                        <span className="font-bold text-[#F65D4E] tabular-nums">
                          {formatPriceVnd(activeBarPoint.revenue)}
                        </span>
                        <span className="text-[#666666] ml-1.5">
                          ({activeBarPoint.orderCount} đơn)
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-[#666666]">
                        Đỉnh ngày:{' '}
                        <strong className="text-[#1E1E1E] tabular-nums">
                          {formatPriceVnd(maxDailyRevenue)}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>

                {maxDailyRevenue <= 0 ? (
                  <div className="h-56 rounded-xl border border-dashed border-[#E8E1D8] bg-[#FAF7F2] flex flex-col items-center justify-center text-center p-6">
                    <p className="text-sm font-semibold text-[#1E1E1E]">
                      Chưa có đơn hàng hoàn tất trong khoảng thời gian này
                    </p>
                    <p className="text-xs text-[#666666] mt-1">
                      Khi đơn hàng được xác nhận hoàn tất và thanh toán, biểu đồ
                      doanh thu sẽ tự động cập nhật tại đây.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="h-56 flex items-end gap-1 sm:gap-1.5 pt-4 pb-1 border-b border-[#E8E1D8]">
                      {data.revenueSeries.map((pt) => {
                        const pct =
                          maxDailyRevenue > 0
                            ? Math.max(
                                pt.revenue > 0 ? 6 : 2,
                                Math.round((pt.revenue / maxDailyRevenue) * 100),
                              )
                            : 2
                        const isSelected = hoveredDate === pt.date
                        return (
                          <button
                            key={pt.date}
                            type="button"
                            onMouseEnter={() => setHoveredDate(pt.date)}
                            onMouseLeave={() => setHoveredDate(null)}
                            onFocus={() => setHoveredDate(pt.date)}
                            onBlur={() => setHoveredDate(null)}
                            title={`${pt.label}: ${formatPriceVnd(pt.revenue)} (${pt.orderCount} đơn)`}
                            aria-label={`Ngày ${pt.label}: ${formatPriceVnd(pt.revenue)}, ${pt.orderCount} đơn`}
                            className="flex-1 h-full flex items-end justify-center group cursor-pointer focus:outline-hidden"
                          >
                            <span
                              style={{ height: `${pct}%` }}
                              className={`w-full max-w-[28px] rounded-t-md transition-colors ${
                                pt.revenue <= 0
                                  ? 'bg-[#E8E1D8]/70'
                                  : isSelected
                                    ? 'bg-[#B83A2E]'
                                    : 'bg-[#F65D4E] group-hover:bg-[#DF4B3E]'
                              }`}
                            />
                          </button>
                        )
                      })}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#666666] tabular-nums">
                      <span>{data.revenueSeries[0]?.label}</span>
                      <span>
                        {
                          data.revenueSeries[
                            Math.floor(data.revenueSeries.length / 2)
                          ]?.label
                        }
                      </span>
                      <span>
                        {data.revenueSeries[data.revenueSeries.length - 1]?.label}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Order Status Breakdown */}
              <div className="lg:col-span-4 rounded-xl border border-[#E8E1D8] bg-white p-5 sm:p-6 space-y-4 shadow-xs">
                <div>
                  <h2 className="text-base font-bold text-[#1E1E1E]">
                    Trạng thái đơn hàng
                  </h2>
                  <p className="text-xs text-[#666666] mt-0.5">
                    Phân bổ theo {periodLabel.toLowerCase()}
                  </p>
                </div>

                <div className="space-y-3.5">
                  {data.statusBreakdown.map((row) => {
                    const pct =
                      totalStatusCount > 0
                        ? Math.round((row.count / totalStatusCount) * 100)
                        : 0
                    return (
                      <div key={row.status} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-semibold text-[#1E1E1E]">
                            {getOrderStatusLabel(row.status as OrderStatus)}
                          </span>
                          <span className="text-[#666666] tabular-nums">
                            <strong className="text-[#1E1E1E]">{row.count}</strong>{' '}
                            ({formatCompactVnd(row.totalAmount)})
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#FAF7F2] overflow-hidden">
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full rounded-full ${getStatusBarColor(row.status)}`}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </section>

            {/* Top Selling Books Table */}
            <section className="rounded-xl border border-[#E8E1D8] bg-white overflow-hidden shadow-xs">
              <div className="px-5 sm:px-6 py-4 border-b border-[#E8E1D8] bg-[#FAF7F2] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#1E1E1E]">
                    Top sách bán chạy nhất ({periodLabel})
                  </h2>
                  <p className="text-xs text-[#666666] mt-0.5">
                    Xếp hạng theo tổng số cuốn bán ra và doanh thu thực thu từ đơn hoàn tất.
                  </p>
                </div>
                <a
                  href="#/admin/books"
                  className="text-xs font-semibold text-[#B83A2E] hover:underline"
                >
                  Quản lý danh mục sách →
                </a>
              </div>

              {data.topSellingBooks.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#666666]">
                  Chưa có dữ liệu sách bán chạy trong khoảng thời gian này.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#E8E1D8] text-xs font-semibold uppercase text-[#666666] bg-white">
                        <th className="py-3 px-4 w-14 text-center">Hạng</th>
                        <th className="py-3 px-4">Tên sách</th>
                        <th className="py-3 px-4">Danh mục</th>
                        <th className="py-3 px-4 text-right">Đơn giá</th>
                        <th className="py-3 px-4 text-right">Đã bán</th>
                        <th className="py-3 px-4 text-right">Doanh thu</th>
                        <th className="py-3 px-4 text-center">Tồn khả dụng</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E1D8]">
                      {data.topSellingBooks.map((book, idx) => (
                        <tr
                          key={book.bookId}
                          className="hover:bg-[#FAF7F2]/60 transition-colors"
                        >
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs font-bold ${
                                idx === 0
                                  ? 'bg-[#F65D4E] text-white'
                                  : idx < 3
                                    ? 'bg-[#FFF0ED] text-[#B83A2E] border border-[#F65D4E]/35'
                                    : 'bg-[#FAF7F2] text-[#666666]'
                              }`}
                            >
                              #{idx + 1}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3 min-w-[220px]">
                              {book.coverImageUrl ? (
                                <img
                                  src={resolveMediaUrl(book.coverImageUrl)}
                                  alt={book.title}
                                  className="w-9 h-12 rounded object-cover border border-[#E8E1D8] shrink-0 bg-[#FAF7F2]"
                                />
                              ) : (
                                <div className="w-9 h-12 rounded border border-[#E8E1D8] bg-[#F6EDE0] shrink-0" />
                              )}
                              <a
                                href={`#/books/${book.bookId}`}
                                className="font-semibold text-[#1E1E1E] hover:text-[#F65D4E] line-clamp-2"
                              >
                                {book.title}
                              </a>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs font-medium text-[#666666]">
                            {book.categoryName}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-[#374151]">
                            {formatPriceVnd(book.price)}
                          </td>
                          <td className="py-3 px-4 text-right font-bold tabular-nums text-[#1E1E1E]">
                            {book.quantitySold.toLocaleString('vi-VN')} cuốn
                          </td>
                          <td className="py-3 px-4 text-right font-bold tabular-nums text-[#B83A2E]">
                            {formatPriceVnd(book.revenue)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border tabular-nums ${
                                book.availableStock <= 0
                                  ? 'bg-[#FFF0ED] text-[#B83A2E] border-[#F65D4E]/40'
                                  : book.availableStock <= 5
                                    ? 'bg-[#FEFCE8] text-[#854D0E] border-[#FDE047]'
                                    : 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]'
                              }`}
                            >
                              {book.availableStock}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Recent Orders + Low Stock Alerts */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-xl border border-[#E8E1D8] bg-white overflow-hidden shadow-xs">
                <div className="px-5 py-4 border-b border-[#E8E1D8] bg-[#FAF7F2] flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#1E1E1E]">
                    Đơn hàng gần đây
                  </h2>
                  <a
                    href="#/admin/orders"
                    className="text-xs font-semibold text-[#B83A2E] hover:underline"
                  >
                    Xem tất cả →
                  </a>
                </div>
                {data.recentOrders.length === 0 ? (
                  <p className="p-6 text-center text-xs text-[#666666]">
                    Chưa có đơn hàng nào.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E8E1D8]">
                    {data.recentOrders.map((o) => (
                      <div
                        key={o.id}
                        className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-[#1E1E1E]">
                              {o.orderCode}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getStatusBadgeClass(o.orderStatus)}`}
                            >
                              {getOrderStatusLabel(o.orderStatus as OrderStatus)}
                            </span>
                          </div>
                          <p className="text-[#666666] truncate">
                            {o.receiverName} • {formatDateTimeVi(o.createdAt)}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-bold text-[#1E1E1E] tabular-nums">
                            {formatPriceVnd(o.totalAmount)}
                          </p>
                          <p className="text-[10px] text-[#666666]">
                            {getPaymentStatusLabel(
                              o.paymentStatus as PaymentStatus,
                            )}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#E8E1D8] bg-white overflow-hidden shadow-xs">
                <div className="px-5 py-4 border-b border-[#E8E1D8] bg-[#FAF7F2] flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#1E1E1E]">
                    Cảnh báo tồn kho thấp
                  </h2>
                  <a
                    href="#/admin/inventory"
                    className="text-xs font-semibold text-[#B83A2E] hover:underline"
                  >
                    Nhập kho ngay →
                  </a>
                </div>
                {data.lowStockBooks.length === 0 ? (
                  <p className="p-6 text-center text-xs text-[#15803D] font-medium">
                    Tất cả đầu sách đang hoạt động đều còn đủ tồn kho an toàn.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E8E1D8]">
                    {data.lowStockBooks.map((item) => (
                      <div
                        key={item.bookId}
                        className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#1E1E1E] truncate">
                            {item.title}
                          </p>
                          <p className="text-[#666666]">
                            {item.categoryName} • Ngưỡng cảnh báo:{' '}
                            {item.lowStockThreshold}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 px-2.5 py-1 rounded-full font-bold border tabular-nums ${
                            item.availableStock <= 0
                              ? 'bg-[#FFF0ED] text-[#B83A2E] border-[#F65D4E]/40'
                              : 'bg-[#FEFCE8] text-[#854D0E] border-[#FDE047]'
                          }`}
                        >
                          {item.availableStock <= 0
                            ? 'Hết hàng'
                            : `Còn ${item.availableStock}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </>
        ) : null}
      </div>
    </main>
  )
}
