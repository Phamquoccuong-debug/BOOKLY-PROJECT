import { useCallback, useEffect, useState } from 'react'
import { OrderReviewModal } from '../../components/order/OrderReviewModal'
import { useAuth } from '../../context/useAuth'
import { formatPriceVnd } from '../../services/bookService'
import { getOwnReview } from '../../services/reviewService'
import {
  cancelMyOrder,
  formatDateTimeVi,
  getMyOrderDetail,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
  parseUtcIsoDate,
  submitMockVnpayCallback,
} from '../../services/orderService'
import type { MockVnpayOutcome, OrderDetailDto, OrderStatus } from '../../types/order'

interface OrderDetailPageProps {
  orderId: string
}

function formatRemainingCountdown(
  expiresAtIso: string | null,
  nowMs: number,
): {
  expired: boolean
  label: string
} {
  const targetDate = parseUtcIsoDate(expiresAtIso)
  if (!targetDate) return { expired: false, label: '—' }

  const diffSec = Math.floor((targetDate.getTime() - nowMs) / 1000)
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

function getStatusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case 'PENDING_PAYMENT':
      return 'bg-[#FDF3F1] text-[#B63A2E] border border-[#F1C9C3]'
    case 'CONFIRMED':
    case 'PROCESSING':
      return 'bg-[#FEF7EC] text-[#B45309] border border-[#F5DCB4]'
    case 'SHIPPING':
      return 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]'
    case 'COMPLETED':
      return 'bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0]'
    case 'CANCELLED':
      return 'bg-[#F3F4F6] text-[#4B5563] border border-[#D1D5DB]'
    default:
      return 'bg-[#F3F4F6] text-[#374151] border border-[#D1D5DB]'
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
  const [refreshTick, setRefreshTick] = useState(0)
  const [reviewMap, setReviewMap] = useState<Record<number, number | null>>({})
  const [reviewModalBookId, setReviewModalBookId] = useState<number | null>(null)
  const [reviewTick, setReviewTick] = useState(0)

  const triggerReload = useCallback(() => {
    setRefreshTick((tick) => tick + 1)
  }, [])

  useEffect(() => {
    if (authStatus !== 'authenticated' || user?.role !== 'Customer') return
    if (!isValidId) return

    let active = true
    void (async () => {
      const res = await getMyOrderDetail(numericId)
      if (!active) return
      if (res.ok) {
        setOrder(res.data)
        setNotFound(false)
        setError(null)
      } else if (res.code === 'not_found') {
        setNotFound(true)
        setOrder(null)
        setError(null)
      } else {
        setError(res.message)
      }
      setLoading(false)
    })()

    return () => {
      active = false
    }
  }, [authStatus, user?.role, isValidId, numericId, refreshTick])

  const isWaitingVnpay =
    order?.orderStatus === 'PENDING_PAYMENT' &&
    order.payment.method === 'VNPAY' &&
    order.payment.status === 'PENDING'

  const canReviewOrder =
    order?.orderStatus === 'COMPLETED' && order.paymentStatus === 'PAID'

  useEffect(() => {
    if (!canReviewOrder || !order) return
    let active = true
    const uniqueBookIds = Array.from(new Set(order.items.map((i) => i.bookId)))

    void (async () => {
      const results = await Promise.all(
        uniqueBookIds.map(async (bookId) => {
          try {
            const own = await getOwnReview(bookId)
            return [bookId, own.review?.rating ?? null] as const
          } catch {
            return [bookId, null] as const
          }
        }),
      )
      if (!active) return
      const nextMap: Record<number, number | null> = {}
      for (const [bookId, rating] of results) {
        nextMap[bookId] = rating
      }
      setReviewMap(nextMap)
    })()

    return () => {
      active = false
    }
  }, [canReviewOrder, order, reviewTick])

  useEffect(() => {
    if (!isWaitingVnpay || !order?.expiresAt) return

    const timer = setInterval(() => {
      const current = Date.now()
      setNowMs(current)
      const expiresDate = parseUtcIsoDate(order.expiresAt)
      if (expiresDate && current >= expiresDate.getTime()) {
        clearInterval(timer)
        triggerReload()
      }
    }, 1000)

    return () => clearInterval(timer)
  }, [isWaitingVnpay, order?.expiresAt, triggerReload])

  if (authStatus === 'loading' || (authStatus === 'authenticated' && user?.role === 'Customer' && loading)) {
    return (
      <main className="bk-commerce">
        <div className="bk-wrap">
          <div className="bk-panel animate-pulse space-y-4">
            <div className="h-6 w-56 bg-[#EFEAE2]" />
            <div className="h-32 bg-[#F7F4EF]" />
          </div>
        </div>
      </main>
    )
  }

  if (authStatus === 'unauthenticated') {
    const loginHref = `#/login?redirect=${encodeURIComponent(`#/orders/${orderId}`)}`
    return (
      <main className="bk-commerce">
        <div className="bk-wrap">
          <div className="bk-panel max-w-xl mx-auto space-y-4">
            <h1 className="text-2xl font-bold text-[#1F2937]">Vui lòng đăng nhập</h1>
            <p className="text-sm text-[#4B5563]">
              Bạn cần đăng nhập bằng tài khoản khách hàng để xem chi tiết đơn hàng.
            </p>
            <div>
              <a href={loginHref} className="bk-primary inline-flex items-center">
                Đăng nhập ngay
              </a>
            </div>
          </div>
        </div>
      </main>
    )
  }

  if (user?.role !== 'Customer') {
    return (
      <main className="bk-commerce">
        <div className="bk-wrap">
          <div className="bk-panel max-w-xl mx-auto space-y-4">
            <h1 className="text-xl font-bold text-[#1F2937]">Trang này dành cho khách hàng</h1>
            <p className="text-sm text-[#4B5563]">
              Tài khoản quản trị có thể theo dõi và cập nhật đơn hàng tại trang Quản trị đơn hàng.
            </p>
            <div>
              <a href="#/admin/orders" className="bk-primary inline-flex items-center">
                Mở Quản trị đơn hàng &rarr;
              </a>
            </div>
          </div>
        </div>
      </main>
    )
  }

  if (notFound || !order) {
    return (
      <main className="bk-commerce">
        <div className="bk-wrap">
          <div className="bk-panel max-w-xl mx-auto space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B63A2E]">
              404 • Không tìm thấy
            </p>
            <h1 className="text-2xl font-bold text-[#1F2937]">Không tìm thấy đơn hàng</h1>
            <p className="text-sm text-[#4B5563]">
              Đơn hàng không tồn tại hoặc không thuộc tài khoản của bạn.
            </p>
            <div>
              <a href="#/orders" className="bk-primary inline-flex items-center">
                &larr; Quay lại lịch sử đơn hàng
              </a>
            </div>
          </div>
        </div>
      </main>
    )
  }

  if (error) {
    return (
      <main className="bk-commerce">
        <div className="bk-wrap">
          <div role="alert" className="bk-panel max-w-xl mx-auto space-y-4">
            <h1 className="text-xl font-bold text-[#1F2937]">Không thể tải đơn hàng</h1>
            <p className="text-sm text-[#B63A2E]">{error}</p>
            <div>
              <button
                type="button"
                onClick={() => {
                  setLoading(true)
                  setError(null)
                  triggerReload()
                }}
                className="bk-primary"
              >
                Thử lại
              </button>
            </div>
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
              ? 'Thanh toán VNPAY thành công. Đơn hàng đã chuyển sang trạng thái Đã xác nhận.'
              : 'Đã ghi nhận giao dịch chưa thành công. Hệ thống đã cấp mã giao dịch (TxnRef) mới để bạn thử lại trước khi hết hạn.',
        })
      } else {
        setFeedback({ type: 'error', text: res.message })
        triggerReload()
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
        triggerReload()
      }
    } finally {
      setMutating(false)
    }
  }

  return (
    <main className="bk-commerce">
      <div className="bk-wrap space-y-6">
        <div className="bk-breadcrumb">
          <a href="#/">Trang chủ</a> / <a href="#/orders">Lịch sử đơn hàng</a> / #{order.orderCode}
        </div>

        {/* Order Header */}
        <div className="bk-panel flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="!m-0 text-xl sm:text-2xl font-bold text-[#1F2937] tabular-nums">
                Đơn hàng #{order.orderCode}
              </h1>
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadgeClass(order.orderStatus)}`}
              >
                {getOrderStatusLabel(order.orderStatus)}
              </span>
            </div>
            <p className="text-sm text-[#4B5563]">
              Đặt lúc {formatDateTimeVi(order.createdAt)} &bull; Cập nhật{' '}
              {formatDateTimeVi(order.updatedAt)}
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-center">
            <a href="#/orders" className="bk-outline inline-flex items-center">
              &larr; Lịch sử đơn
            </a>
            <button
              type="button"
              onClick={() => triggerReload()}
              disabled={mutating}
              className="bk-outline"
            >
              Làm mới
            </button>
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className={`px-4 py-3 rounded-lg border text-sm font-medium ${
              feedback.type === 'success'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                : 'bg-[#FDF3F1] border-[#F1C9C3] text-[#B63A2E]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* VNPAY Payment Confirmation Panel */}
        {isWaitingVnpay && order.payment.txnRef && (
          <section className="rounded-xl border border-[#E5C9C3] bg-[#FDF6F4] p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EFE0DC]">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[#B63A2E]">
                  Cổng thanh toán VNPAY
                </p>
                <h2 className="text-lg sm:text-xl font-bold text-[#1F2937]">
                  Đơn hàng đang chờ xác nhận thanh toán
                </h2>
              </div>
              <div className="sm:text-right bg-white border border-[#EFE0DC] rounded-lg px-4 py-2.5">
                <p className="text-xs text-[#6B7280]">Thời gian giữ hàng còn lại</p>
                <p className="text-2xl font-bold text-[#B63A2E] tabular-nums">{countdown.label}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white border border-[#EFE0DC] rounded-lg p-4 text-sm">
              <div>
                <span className="text-xs text-[#6B7280] block">Mã giao dịch hiện hành (TxnRef)</span>
                <span className="font-mono font-semibold text-[#1F2937] break-all">
                  {order.payment.txnRef}
                </span>
              </div>
              <div>
                <span className="text-xs text-[#6B7280] block">Số tiền cần thanh toán</span>
                <span className="font-bold text-[#B63A2E] text-base tabular-nums">
                  {formatPriceVnd(order.payment.amount)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={mutating || countdown.expired}
                onClick={() => void handleMockVnpay('PAID')}
                className="px-5 py-2.5 rounded-lg bg-[#15803D] hover:bg-[#166534] disabled:opacity-45 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {mutating ? 'Đang xử lý...' : 'Xác nhận đã thanh toán VNPAY'}
              </button>

              <button
                type="button"
                disabled={mutating || countdown.expired}
                onClick={() => void handleMockVnpay('FAILED')}
                className="bk-outline disabled:opacity-45"
              >
                Báo giao dịch thất bại
              </button>
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Items + Shipping Address */}
          <div className="lg:col-span-8 space-y-6">
            <section className="bk-panel !p-0 overflow-hidden">
              <div className="px-6 py-4 border-b border-[#EAECEF] bg-[#FAF7F2]">
                <h2 className="text-base font-bold text-[#1F2937]">
                  Sản phẩm trong đơn ({order.items.length} đầu sách)
                </h2>
              </div>
              <div className="divide-y divide-[#F0F1F4]">
                {order.items.map((item) => {
                  const ratedStars = reviewMap[item.bookId] ?? null
                  return (
                    <div
                      key={item.id}
                      className="px-6 py-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="min-w-0 space-y-1 flex-1">
                        <a
                          href={`#/books/${item.bookId}`}
                          className="font-semibold text-sm sm:text-base text-[#1F2937] hover:text-[#B63A2E] transition-colors"
                        >
                          {item.bookTitleSnapshot}
                        </a>
                        <p className="text-xs text-[#6B7280] tabular-nums">
                          {formatPriceVnd(item.unitPrice)} &times; {item.quantity}
                        </p>
                        {canReviewOrder && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {ratedStars !== null ? (
                              <span className="text-xs font-semibold text-[#D97706]">
                                {'★'.repeat(ratedStars)}
                                {'☆'.repeat(5 - ratedStars)}{' '}
                                <span className="text-[#15803D] font-medium">
                                  (Đã đánh giá)
                                </span>
                              </span>
                            ) : (
                              <span className="text-xs text-[#6B7280]">
                                Bạn chưa đánh giá sách này
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setReviewModalBookId(item.bookId)}
                              className="px-2.5 py-1 rounded-lg border border-[#F65D4E]/45 bg-[#FFF0ED] text-[#B83A2E] hover:bg-[#F65D4E] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                            >
                              {ratedStars !== null
                                ? 'Sửa đánh giá'
                                : '★ Đánh giá sách'}
                            </button>
                          </div>
                        )}
                      </div>
                      <span className="text-sm sm:text-base font-bold text-[#1F2937] shrink-0 tabular-nums">
                        {formatPriceVnd(item.lineTotal)}
                      </span>
                    </div>
                  )
                })}
              </div>
            </section>

            <section className="bk-panel !p-0 overflow-hidden">
              <div className="px-6 py-4 border-b border-[#EAECEF] bg-[#FAF7F2]">
                <h2 className="text-base font-bold text-[#1F2937]">Thông tin người nhận</h2>
              </div>
              <dl className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs text-[#6B7280]">Người nhận</dt>
                  <dd className="font-semibold text-[#1F2937] mt-1">{order.receiverName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6B7280]">Số điện thoại</dt>
                  <dd className="font-semibold text-[#1F2937] mt-1 tabular-nums">
                    {order.receiverPhone}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#6B7280]">Địa chỉ giao hàng</dt>
                  <dd className="text-[#1F2937] mt-1">
                    {order.addressLine}, {order.ward}, {order.district}, {order.province}
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          {/* Right Column: Payment Summary & Cancel */}
          <aside className="lg:col-span-4 space-y-5">
            <section className="bk-panel !p-0 overflow-hidden">
              <div className="px-6 py-4 border-b border-[#EAECEF] bg-[#FAF7F2]">
                <h2 className="text-base font-bold text-[#1F2937]">Chi tiết thanh toán</h2>
              </div>
              <div className="p-6 space-y-3 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-[#6B7280]">Phương thức</span>
                  <span className="font-semibold text-[#1F2937] text-right">
                    {getPaymentMethodLabel(order.payment.method)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#6B7280]">Trạng thái thanh toán</span>
                  <span className="font-semibold text-[#1F2937]">
                    {getPaymentStatusLabel(order.paymentStatus)}
                  </span>
                </div>
                {order.paidAt && (
                  <div className="flex justify-between gap-3">
                    <span className="text-[#6B7280]">Thanh toán lúc</span>
                    <span className="text-xs font-medium text-[#1F2937] tabular-nums">
                      {formatDateTimeVi(order.paidAt)}
                    </span>
                  </div>
                )}
                {order.payment.requiresReview && (
                  <p className="text-xs text-[#B63A2E] bg-[#FDF3F1] border border-[#F1C9C3] rounded-lg p-3 font-medium">
                    Đơn đã thanh toán và bị hủy — đang chờ quản trị viên soát xét hoàn tiền thủ công.
                  </p>
                )}

                <div className="pt-3 border-t border-[#EAECEF] space-y-2">
                  <div className="flex justify-between">
                    <span className="text-[#6B7280]">Tạm tính</span>
                    <span className="font-semibold text-[#1F2937] tabular-nums">
                      {formatPriceVnd(order.subtotal)}
                    </span>
                  </div>
                  {order.discountAmount > 0 && (
                    <div className="flex justify-between text-[#15803D]">
                      <span>Giảm giá ưu đãi</span>
                      <span className="font-semibold tabular-nums">
                        -{formatPriceVnd(order.discountAmount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[#6B7280]">Phí vận chuyển</span>
                    <span className="font-semibold text-[#1F2937] tabular-nums">
                      {formatPriceVnd(order.shippingFee)}
                    </span>
                  </div>
                  <div className="pt-3 border-t border-[#E5E7EB] flex justify-between items-baseline">
                    <span className="font-bold text-[#1F2937]">Tổng thanh toán</span>
                    <span className="text-xl font-bold text-[#B63A2E] tabular-nums">
                      {formatPriceVnd(order.totalAmount)}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {canCustomerCancel && (
              <div className="bk-panel space-y-3">
                {confirmCancel ? (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-[#B63A2E] leading-relaxed">
                      Xác nhận hủy đơn hàng #{order.orderCode}? Tồn kho đang giữ và lượt ưu đãi (nếu có) sẽ được hoàn trả ngay.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() => void handleCancelOrder()}
                        className="bk-primary flex-1 disabled:opacity-45"
                      >
                        {mutating ? 'Đang hủy...' : 'Xác nhận hủy'}
                      </button>
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() => setConfirmCancel(false)}
                        className="bk-outline"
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
                    className="bk-outline w-full"
                  >
                    Hủy đơn hàng
                  </button>
                )}
              </div>
            )}

            {isPaidVnpay && (
              <p className="text-xs text-[#4B5563] bk-panel leading-relaxed">
                Đơn hàng VNPAY đã thanh toán không thể tự hủy trực tiếp. Nếu cần hỗ trợ thay đổi hoặc hoàn tiền, vui lòng liên hệ nhân viên cửa hàng.
              </p>
            )}
          </aside>
        </div>
      </div>

      {reviewModalBookId !== null && (
        <OrderReviewModal
          orderId={order.id}
          orderCode={order.orderCode}
          initialItems={order.items}
          initialBookId={reviewModalBookId}
          onClose={() => setReviewModalBookId(null)}
          onReviewUpdated={() => setReviewTick((t) => t + 1)}
        />
      )}
    </main>
  )
}
