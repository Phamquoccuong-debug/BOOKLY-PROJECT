import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../context/useAuth'
import { formatPriceVnd } from '../../services/bookService'
import {
  cancelMyOrder,
  formatDateTimeVi,
  getMyOrderDetail,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
  submitMockVnpayCallback,
} from '../../services/orderService'
import type { MockVnpayOutcome, OrderDetailDto } from '../../types/order'

interface OrderDetailPageProps {
  orderId: string
}

function formatRemainingCountdown(expiresAtIso: string | null, nowMs: number): {
  expired: boolean
  label: string
} {
  if (!expiresAtIso) return { expired: false, label: '—' }
  const targetMs = new Date(expiresAtIso).getTime()
  if (Number.isNaN(targetMs)) return { expired: false, label: '—' }

  const diffSec = Math.floor((targetMs - nowMs) / 1000)
  if (diffSec <= 0) {
    return { expired: true, label: '00:00' }
  }

  const mins = Math.floor(diffSec / 60)
  const secs = diffSec % 60
  return {
    expired: false,
    label: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
  }
}

export function OrderDetailPage({ orderId }: OrderDetailPageProps) {
  const { user, status: authStatus } = useAuth()
  const numericId = Number(orderId)
  const isValidId = Number.isInteger(numericId) && numericId > 0

  const [order, setOrder] = useState<OrderDetailDto | null>(null)
  const [loading, setLoading] = useState(isValidId)
  const [notFound, setNotFound] = useState(!isValidId)
  const [error, setError] = useState<string | null>(null)

  const [nowMs, setNowMs] = useState(() => Date.now())
  const [mutating, setMutating] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const loadDetail = useCallback(async () => {
    if (!isValidId) {
      setNotFound(true)
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    setNotFound(false)

    const res = await getMyOrderDetail(numericId)
    if (res.ok) {
      setOrder(res.data)
    } else if (res.code === 'not_found') {
      setNotFound(true)
      setOrder(null)
    } else {
      setError(res.message)
    }
    setLoading(false)
  }, [isValidId, numericId])

  useEffect(() => {
    if (authStatus !== 'authenticated' || user?.role !== 'Customer') return
    void loadDetail()
  }, [authStatus, user?.role, loadDetail])

  // Live 1-second countdown for PENDING_PAYMENT VNPAY orders
  const isWaitingVnpay =
    order?.orderStatus === 'PENDING_PAYMENT' &&
    order.payment.method === 'VNPAY' &&
    order.payment.status === 'PENDING'

  useEffect(() => {
    if (!isWaitingVnpay || !order?.expiresAt) return

    const timer = setInterval(() => {
      const current = Date.now()
      setNowMs(current)
      const expiresMs = new Date(order.expiresAt!).getTime()
      if (!Number.isNaN(expiresMs) && current >= expiresMs) {
        clearInterval(timer)
        void loadDetail()
      }
    }, 1000)

    return () => clearInterval(timer)
  }, [isWaitingVnpay, order?.expiresAt, loadDetail])

  if (authStatus === 'loading' || loading) {
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="border border-[#D4D1C7] bg-white p-10 animate-pulse space-y-4">
            <div className="h-6 w-56 bg-[#E6E4DC]" />
            <div className="h-32 bg-[#ECEAE3]" />
          </div>
        </div>
      </main>
    )
  }

  if (authStatus === 'unauthenticated') {
    const loginHref = `#/login?redirect=${encodeURIComponent(`#/orders/${orderId}`)}`
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-16">
        <div className="max-w-xl mx-auto px-4">
          <div className="border-[1.5px] border-[#111111] bg-white p-8 space-y-5">
            <h1 className="text-2xl font-black uppercase text-[#111111]">Vui lòng đăng nhập</h1>
            <a
              href={loginHref}
              className="inline-block px-6 py-3 bg-[#111111] hover:bg-[#D9381E] text-white font-mono text-xs font-bold uppercase tracking-wider"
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
      <main className="flex-1 w-full bg-[#F8F8F5] py-16">
        <div className="max-w-xl mx-auto px-4">
          <div className="border-[1.5px] border-[#111111] bg-white p-8 space-y-4">
            <h1 className="text-xl font-black uppercase text-[#111111]">
              Trang này dành cho khách hàng
            </h1>
            <a
              href="#/admin/orders"
              className="inline-block px-5 py-2.5 bg-[#111111] text-white font-mono text-xs font-bold uppercase"
            >
              Mở Quản trị đơn hàng &rarr;
            </a>
          </div>
        </div>
      </main>
    )
  }

  if (notFound || !order) {
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-16">
        <div className="max-w-xl mx-auto px-4">
          <div className="border-[1.5px] border-[#111111] bg-white p-8 space-y-4">
            <p className="font-mono text-xs font-bold uppercase text-[#D9381E]">404 / KHÔNG TÌM THẤY</p>
            <h1 className="text-2xl font-black uppercase text-[#111111]">Không tìm thấy đơn hàng</h1>
            <p className="text-sm text-[#555550]">
              Đơn hàng không tồn tại hoặc không thuộc tài khoản của bạn.
            </p>
            <a
              href="#/orders"
              className="inline-block px-5 py-2.5 bg-[#111111] hover:bg-[#D9381E] text-white font-mono text-xs font-bold uppercase"
            >
              &larr; Danh sách đơn hàng
            </a>
          </div>
        </div>
      </main>
    )
  }

  if (error) {
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-16">
        <div className="max-w-xl mx-auto px-4">
          <div role="alert" className="border-[1.5px] border-[#D9381E] bg-white p-8 space-y-4">
            <h1 className="text-xl font-black uppercase text-[#111111]">Không thể tải đơn hàng</h1>
            <p className="text-sm text-[#555550]">{error}</p>
            <button
              type="button"
              onClick={() => void loadDetail()}
              className="px-5 py-2.5 bg-[#111111] text-white font-mono text-xs font-bold uppercase cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        </div>
      </main>
    )
  }

  const countdown = formatRemainingCountdown(order.expiresAt, nowMs)
  const canCustomerCancel =
    (order.payment.method === 'COD' &&
      (order.orderStatus === 'CONFIRMED' || order.orderStatus === 'PROCESSING')) ||
    (order.payment.method === 'VNPAY' && order.orderStatus === 'PENDING_PAYMENT')

  const isPaidVnpay =
    order.payment.method === 'VNPAY' &&
    order.paymentStatus === 'PAID' &&
    order.orderStatus !== 'COMPLETED' &&
    order.orderStatus !== 'CANCELLED'

  const handleMockVnpay = async (outcome: MockVnpayOutcome) => {
    if (!order.payment.txnRef || mutating) return
    setMutating(true)
    setFeedback(null)
    try {
      const res = await submitMockVnpayCallback(order.id, order.payment.txnRef, outcome)
      if (res.ok) {
        setOrder(res.data)
        setFeedback({
          type: outcome === 'PAID' ? 'success' : 'error',
          text:
            outcome === 'PAID'
              ? 'Mô phỏng thanh toán VNPAY thành công. Đơn hàng đã chuyển sang Đã xác nhận.'
              : 'Đã ghi nhận giao dịch thất bại. Hệ thống đã cấp mã giao dịch (TxnRef) mới để bạn thử lại trước khi hết hạn.',
        })
      } else {
        setFeedback({ type: 'error', text: res.message })
        await loadDetail()
      }
    } finally {
      setMutating(false)
    }
  }

  const handleCancelOrder = async () => {
    if (mutating) return
    setMutating(true)
    setFeedback(null)
    try {
      const res = await cancelMyOrder(order.id)
      setConfirmCancel(false)
      if (res.ok) {
        setOrder(res.data)
        setFeedback({
          type: 'success',
          text: 'Đã hủy đơn hàng và hoàn trả tồn kho giữ chỗ thành công.',
        })
      } else {
        setFeedback({ type: 'error', text: res.message })
        await loadDetail()
      }
    } finally {
      setMutating(false)
    }
  }

  return (
    <main className="flex-1 w-full bg-[#F8F8F5] py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="pb-5 border-b-[1.5px] border-[#111111] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <a
              href="#/orders"
              className="inline-block font-mono text-xs font-bold uppercase tracking-wider text-[#555550] hover:text-[#D9381E]"
            >
              &larr; Danh sách đơn hàng
            </a>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-mono text-2xl sm:text-3xl font-bold text-[#111111]">
                {order.orderCode}
              </h1>
              <span
                className={`px-2.5 py-1 font-mono text-xs font-bold uppercase border ${
                  order.orderStatus === 'PENDING_PAYMENT'
                    ? 'bg-[#D9381E] border-[#D9381E] text-white'
                    : order.orderStatus === 'CANCELLED'
                      ? 'border-[#D9381E] text-[#D9381E] bg-[#FDF4F3]'
                      : order.orderStatus === 'COMPLETED'
                        ? 'border-[#1F4E3D] text-[#1F4E3D] bg-[#EEF5F1]'
                        : 'border-[#111111] text-[#111111] bg-[#F0EFEA]'
                }`}
              >
                {getOrderStatusLabel(order.orderStatus)}
              </span>
            </div>
            <p className="text-xs text-[#555550]">
              Đặt lúc {formatDateTimeVi(order.createdAt)} • Cập nhật {formatDateTimeVi(order.updatedAt)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadDetail()}
            disabled={mutating}
            className="self-start sm:self-auto px-4 py-2 border border-[#111111] bg-white hover:bg-[#111111] hover:text-white font-mono text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
          >
            Làm mới
          </button>
        </div>

        {feedback && (
          <div
            role="status"
            className={`border px-4 py-3 text-xs sm:text-sm font-medium ${
              feedback.type === 'success'
                ? 'bg-[#EEF5F1] border-[#1F4E3D] text-[#1F4E3D]'
                : 'bg-[#FDF4F3] border-[#D9381E] text-[#D9381E]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Sandbox VNPAY Payment Panel (only when VNPAY & PENDING_PAYMENT) */}
        {isWaitingVnpay && order.payment.txnRef && (
          <section className="border-[1.5px] border-[#111111] bg-[#111111] text-[#F8F8F5] p-6 sm:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/15">
              <div className="space-y-1">
                <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#D9381E]">
                  VNPAY SANDBOX / MÔ PHỎNG THANH TOÁN
                </p>
                <h2 className="text-xl font-black uppercase tracking-tight">
                  Đơn hàng đang chờ xác nhận thanh toán
                </h2>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-mono text-[10px] uppercase text-white/60">Thời gian giữ hàng còn lại</p>
                <p className="font-mono text-2xl font-bold text-[#D9381E] tabular-nums">
                  {countdown.label}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono bg-white/5 border border-white/15 p-4">
              <div>
                <span className="text-white/55 block">MÃ GIAO DỊCH HIỆN HÀNH (TXNREF)</span>
                <span className="font-bold text-white break-all">{order.payment.txnRef}</span>
              </div>
              <div>
                <span className="text-white/55 block">SỐ TIỀN THANH TOÁN</span>
                <span className="font-bold text-white tabular-nums">
                  {formatPriceVnd(order.payment.amount)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={mutating || countdown.expired}
                onClick={() => void handleMockVnpay('PAID')}
                className="px-6 py-3 bg-[#1F4E3D] hover:bg-[#163A2D] disabled:opacity-45 text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                {mutating ? 'Đang xử lý...' : 'Mô phỏng thanh toán thành công (PAID)'}
              </button>

              <button
                type="button"
                disabled={mutating || countdown.expired}
                onClick={() => void handleMockVnpay('FAILED')}
                className="px-6 py-3 border border-[#D9381E] text-[#D9381E] hover:bg-[#D9381E] hover:text-white disabled:opacity-45 font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                Mô phỏng thất bại (FAILED)
              </button>
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Items & Shipping Address */}
          <div className="lg:col-span-8 space-y-6">
            <section className="bg-white border-[1.5px] border-[#111111]">
              <div className="px-6 py-3.5 border-b border-[#111111] bg-[#F0EFEA] font-mono text-xs font-bold uppercase tracking-[0.16em]">
                Sản phẩm trong đơn ({order.items.length} đầu sách)
              </div>
              <div className="divide-y divide-[#D4D1C7]">
                {order.items.map((item) => (
                  <div key={item.id} className="px-6 py-4 flex items-center justify-between gap-4">
                    <div className="min-w-0 space-y-0.5">
                      <a
                        href={`#/books/${item.bookId}`}
                        className="font-bold text-sm text-[#111111] hover:text-[#D9381E] transition-colors"
                      >
                        {item.bookTitleSnapshot}
                      </a>
                      <p className="font-mono text-xs text-[#555550] tabular-nums">
                        {formatPriceVnd(item.unitPrice)} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#111111] shrink-0 tabular-nums">
                      {formatPriceVnd(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white border-[1.5px] border-[#111111]">
              <div className="px-6 py-3.5 border-b border-[#111111] bg-[#F0EFEA] font-mono text-xs font-bold uppercase tracking-[0.16em]">
                Thông tin người nhận
              </div>
              <dl className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="font-mono text-[10px] uppercase text-[#555550]">Người nhận</dt>
                  <dd className="font-bold text-[#111111] mt-0.5">{order.receiverName}</dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase text-[#555550]">Số điện thoại</dt>
                  <dd className="font-mono font-bold text-[#111111] mt-0.5">{order.receiverPhone}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="font-mono text-[10px] uppercase text-[#555550]">Địa chỉ giao hàng</dt>
                  <dd className="text-[#111111] mt-0.5">
                    {order.addressLine}, {order.ward}, {order.district}, {order.province}
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          {/* Right: Payment Summary & Cancel */}
          <aside className="lg:col-span-4 space-y-6">
            <section className="bg-white border-[1.5px] border-[#111111]">
              <div className="px-6 py-3.5 border-b border-[#111111] bg-[#F0EFEA] font-mono text-xs font-bold uppercase tracking-[0.16em]">
                Chi tiết thanh toán
              </div>
              <div className="p-6 space-y-3 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-[#555550]">Phương thức</span>
                  <span className="font-bold text-right">{getPaymentMethodLabel(order.payment.method)}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#555550]">Trạng thái TT</span>
                  <span className="font-mono text-xs font-bold uppercase">
                    {getPaymentStatusLabel(order.paymentStatus)}
                  </span>
                </div>
                {order.paidAt && (
                  <div className="flex justify-between gap-3">
                    <span className="text-[#555550]">Thanh toán lúc</span>
                    <span className="font-mono text-xs">{formatDateTimeVi(order.paidAt)}</span>
                  </div>
                )}
                {order.payment.requiresReview && (
                  <p className="text-xs text-[#D9381E] bg-[#FDF4F3] border border-[#D9381E] p-2.5 font-medium">
                    Đơn đã thanh toán và bị hủy — đang chờ quản trị viên soát xét hoàn tiền thủ công.
                  </p>
                )}

                <div className="pt-3 border-t border-[#D4D1C7] space-y-2">
                  <div className="flex justify-between">
                    <span className="text-[#555550]">Tạm tính</span>
                    <span className="font-mono font-bold tabular-nums">{formatPriceVnd(order.subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#555550]">Phí vận chuyển</span>
                    <span className="font-mono font-bold tabular-nums">{formatPriceVnd(order.shippingFee)}</span>
                  </div>
                  <div className="pt-3 border-t-[1.5px] border-[#111111] flex justify-between items-baseline">
                    <span className="font-mono text-xs font-bold uppercase">Tổng cộng</span>
                    <span className="font-mono text-xl font-bold text-[#111111] tabular-nums">
                      {formatPriceVnd(order.totalAmount)}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {canCustomerCancel && (
              <div className="bg-white border border-[#111111] p-5 space-y-3">
                {confirmCancel ? (
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-[#D9381E]">
                      Xác nhận hủy đơn hàng {order.orderCode}? Tồn kho đang giữ sẽ được hoàn trả ngay.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() => void handleCancelOrder()}
                        className="flex-1 py-2.5 bg-[#D9381E] text-white font-mono text-xs font-bold uppercase cursor-pointer disabled:opacity-45"
                      >
                        {mutating ? 'Đang hủy...' : 'Xác nhận hủy'}
                      </button>
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() => setConfirmCancel(false)}
                        className="px-4 py-2.5 border border-[#111111] font-mono text-xs font-bold uppercase cursor-pointer"
                      >
                        Giữ lại
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={mutating}
                    onClick={() => setConfirmCancel(true)}
                    className="w-full py-2.5 border border-[#D9381E] text-[#D9381E] hover:bg-[#D9381E] hover:text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    Hủy đơn hàng
                  </button>
                )}
              </div>
            )}

            {isPaidVnpay && (
              <p className="text-xs text-[#555550] bg-white border border-[#D4D1C7] p-4 leading-relaxed">
                Đơn hàng VNPAY đã thanh toán không thể tự hủy trực tiếp. Nếu cần hỗ trợ thay đổi hoặc hoàn tiền, vui lòng liên hệ nhân viên cửa hàng.
              </p>
            )}
          </aside>
        </div>
      </div>
    </main>
  )
}
