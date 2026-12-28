import { useEffect, useState } from 'react'
import { OrderReviewModal } from '../../components/order/OrderReviewModal'
import {
  getMyOrders,
  formatDateTimeVi,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
} from '../../services/orderService'
import { formatPriceVnd } from '../../services/bookService'
import type { OrderSummaryDto, OrderStatus } from '../../types/order'

const tabs: [OrderStatus | '', string][] = [
  ['', 'Tất cả'],
  ['PENDING_PAYMENT', 'Chờ thanh toán'],
  ['CONFIRMED', 'Đã xác nhận'],
  ['PROCESSING', 'Đang xử lý'],
  ['SHIPPING', 'Đang giao'],
  ['COMPLETED', 'Đã giao'],
  ['CANCELLED', 'Đã hủy / hết hạn'],
]

export function MyOrdersPage() {
  const [tab, setTab] = useState<OrderStatus | ''>('')
  const [page, setPage] = useState(1)
  const [last, setLast] = useState(0)
  const [orders, setOrders] = useState<OrderSummaryDto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reviewOrder, setReviewOrder] = useState<{
    id: number
    orderCode: string
  } | null>(null)

  useEffect(() => {
    let active = true
    void (async () => {
      await Promise.resolve()
      if (!active) return
      setLoading(true)
      setError('')
      const r = await getMyOrders({
        orderStatus: tab || undefined,
        page,
        pageSize: 10,
      })
      if (!active) return
      if (r.ok) {
        setOrders(r.data.items)
        setLast(r.data.totalPages)
      } else setError(r.message)
      setLoading(false)
    })()
    return () => {
      active = false
    }
  }, [tab, page])

  return (
    <section className="bk-order-history">
      <h1>Lịch sử đơn hàng</h1>
      <p>
        Theo dõi đơn hàng, trạng thái thanh toán và đánh giá sách sau khi nhận
        hàng.
      </p>
      <div className="bk-history-tabs">
        {tabs.map(([v, label]) => (
          <button
            className={tab === v ? 'active' : ''}
            key={v}
            onClick={() => {
              setTab(v)
              setPage(1)
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {loading ? (
        <p>Đang tải đơn hàng…</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : orders.length ? (
        <>
          <div className="bk-history-table">
            <table>
              <thead>
                <tr>
                  <th>Mã đơn hàng</th>
                  <th>Trạng thái</th>
                  <th>Thanh toán</th>
                  <th>Tổng tiền</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const canReview =
                    o.orderStatus === 'COMPLETED' && o.paymentStatus === 'PAID'
                  return (
                    <tr key={o.id}>
                      <td>
                        <a href={'#/orders/' + o.id}>#{o.orderCode}</a>
                        <small>{formatDateTimeVi(o.createdAt)}</small>
                      </td>
                      <td>{getOrderStatusLabel(o.orderStatus)}</td>
                      <td>
                        {getPaymentStatusLabel(o.paymentStatus)}
                        <small>{getPaymentMethodLabel(o.paymentMethod)}</small>
                      </td>
                      <td>{formatPriceVnd(o.totalAmount)}</td>
                      <td>
                        <div className="flex flex-wrap items-center gap-2">
                          <a href={'#/orders/' + o.id}>Xem chi tiết</a>
                          {canReview && (
                            <button
                              type="button"
                              onClick={() =>
                                setReviewOrder({
                                  id: o.id,
                                  orderCode: o.orderCode,
                                })
                              }
                              className="px-2.5 py-1 rounded-lg bg-[#FFF0ED] border border-[#F65D4E]/45 text-[#B83A2E] hover:bg-[#F65D4E] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                            >
                              ★ Đánh giá
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {last > 1 && (
            <div className="bk-pagination">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Trước
              </button>
              <span>
                Trang {page}/{last}
              </span>
              <button
                disabled={page >= last}
                onClick={() => setPage((p) => p + 1)}
              >
                Sau
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="bk-panel">
          Chưa có đơn hàng phù hợp. <a href="#/books">Khám phá sách</a>
        </div>
      )}

      {reviewOrder && (
        <OrderReviewModal
          orderId={reviewOrder.id}
          orderCode={reviewOrder.orderCode}
          onClose={() => setReviewOrder(null)}
        />
      )}
    </section>
  )
}
