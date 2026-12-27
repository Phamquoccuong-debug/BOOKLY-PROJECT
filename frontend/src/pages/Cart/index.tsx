import { VoucherBox } from '../../components/ui/VoucherBox'
import { useVoucherQuote } from '../../components/ui/useVoucherQuote'
import { useEffect, useState } from 'react'
import { resolveMediaUrl } from '../../config/api'
import { useAuth } from '../../context/useAuth'
import { useCart } from '../../context/useCart'
import { formatPriceVnd } from '../../services/bookService'
import { getShippingFee } from '../../services/settingsService'
import { MAX_CART_ITEM_QUANTITY } from '../../types/cart'
import { FavoriteButton } from '../../components/ui/FavoriteButton'

export function CartPage() {
  const { user, status } = useAuth()
  const {
    items,
    loading,
    error,
    pendingBookIds,
    clearing,
    updateQuantity,
    removeFromCart,
    refreshCart,
    clearCart,
  } = useCart()
  const [unselectedState, setUnselectedState] = useState<{
      userId: number | undefined
      ids: number[]
    }>({ userId: undefined, ids: [] }),
    [shipping, setShipping] = useState<number | null>(null),
    [message, setMessage] = useState('')
  const customer = status === 'authenticated' && user?.role === 'Customer'
  const unselected =
    unselectedState.userId === user?.userId ? unselectedState.ids : []
  const setUnselected = (
    updater: number[] | ((prev: number[]) => number[]),
  ) => {
    setUnselectedState((prev) => {
      const current = prev.userId === user?.userId ? prev.ids : []
      const next = typeof updater === 'function' ? updater(current) : updater
      return { userId: user?.userId, ids: next }
    })
  }
  useEffect(() => {
    if (!customer) return
    let live = true
    void getShippingFee().then((r) => {
      if (live) {
        if (r.ok) setShipping(r.data.shippingFee)
        else setMessage(r.message)
      }
    })
    return () => {
      live = false
    }
  }, [customer])
  const available = items.filter((i) => i.isAvailable),
    selected = available.filter((i) => !unselected.includes(i.bookId))
  const subtotal = selected.reduce((sum, i) => sum + i.lineTotal, 0),
    all = available.length > 0 && selected.length === available.length
  const voucher = useVoucherQuote(
    selected.map((x) => x.bookId),
    subtotal,
    customer && selected.length > 0,
  )
  const fee = voucher.quote?.shippingFee ?? shipping
  const discount = voucher.quote?.discountAmount ?? 0
  const update = async (id: number, qty: number) => {
    const r = await updateQuantity(id, qty)
    setMessage(r.ok ? '' : r.message || 'Không thể cập nhật.')
  }
  const remove = async (id: number) => {
    const r = await removeFromCart(id)
    setMessage(
      r.ok ? 'Đã xóa sách khỏi giỏ hàng.' : r.message || 'Không thể xóa.',
    )
  }
  const checkoutHref =
    '#/checkout?selected=' +
    selected.map((x) => x.bookId).join(',') +
    (voucher.quote ? '&voucher=' + encodeURIComponent(voucher.quote.code) : '')
  return (
    <main className="bk-commerce">
      <div className="bk-wrap">
        <div className="bk-breadcrumb">
          <a href="#/">Trang chủ</a> / Giỏ hàng
        </div>
        <h1>Giỏ hàng</h1>
        {status === 'loading' || loading ? (
          <p>Đang tải giỏ hàng…</p>
        ) : !customer ? (
          <div className="bk-panel">
            <h2>Vui lòng đăng nhập tài khoản khách hàng</h2>
            <p>Giỏ hàng được lưu theo tài khoản.</p>
            <a className="bk-primary" href="#/login?redirect=%23%2Fcart">
              Đăng nhập
            </a>
          </div>
        ) : error ? (
          <div className="bk-panel" role="alert">
            {error} <button onClick={() => void refreshCart()}>Thử lại</button>
          </div>
        ) : items.length === 0 ? (
          <div className="bk-panel">
            <h2>Giỏ hàng đang trống</h2>
            <a className="bk-primary" href="#/books">
              Khám phá sách
            </a>
          </div>
        ) : (
          <div className="bk-cart-layout">
            <div>
              <div className="bk-cart-table">
                <div className="bk-cart-row bk-cart-heading">
                  <label>
                    <input
                      type="checkbox"
                      checked={all}
                      disabled={!available.length}
                      onChange={() =>
                        setUnselected(all ? available.map((i) => i.bookId) : [])
                      }
                    />{' '}
                    Chọn tất cả
                  </label>
                  <span>Đơn giá</span>
                  <span>Số lượng</span>
                  <span>Thành tiền</span>
                  <span />
                </div>
                {items.map((i) => (
                  <div className="bk-cart-row" key={i.bookId}>
                    <div className="bk-cart-book">
                      <input
                        type="checkbox"
                        aria-label={'Chọn ' + i.title}
                        checked={
                          i.isAvailable && !unselected.includes(i.bookId)
                        }
                        disabled={!i.isAvailable}
                        onChange={() =>
                          setUnselected((v) =>
                            v.includes(i.bookId)
                              ? v.filter((x) => x !== i.bookId)
                              : [...v, i.bookId],
                          )
                        }
                      />
                      <a href={'#/books/' + i.bookId}>
                        {i.coverImageUrl && (
                          <img src={resolveMediaUrl(i.coverImageUrl)} alt={i.title} />
                        )}
                      </a>
                      <div>
                        <a href={'#/books/' + i.bookId}>{i.title}</a>
                        <small>
                          {i.isAvailable ? 'Còn hàng' : 'Không đủ tồn kho'}
                        </small>
                        <FavoriteButton
                          bookId={i.bookId}
                          className="bk-heart-inline"
                        />
                      </div>
                    </div>
                    <span>{formatPriceVnd(i.unitPrice)}</span>
                    <div className="bk-qty">
                      <div>
                        <button
                          aria-label={'Giảm ' + i.title}
                          disabled={
                            i.quantity <= 1 ||
                            pendingBookIds.includes(i.bookId) ||
                            clearing
                          }
                          onClick={() => void update(i.bookId, i.quantity - 1)}
                        >
                          −
                        </button>
                        <span>{i.quantity}</span>
                        <button
                          aria-label={'Tăng ' + i.title}
                          disabled={
                            i.quantity >=
                              Math.min(
                                i.availableStock,
                                MAX_CART_ITEM_QUANTITY,
                              ) ||
                            pendingBookIds.includes(i.bookId) ||
                            clearing
                          }
                          onClick={() => void update(i.bookId, i.quantity + 1)}
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <strong>{formatPriceVnd(i.lineTotal)}</strong>
                    <button
                      className="bk-delete"
                      disabled={pendingBookIds.includes(i.bookId) || clearing}
                      aria-label={'Xóa ' + i.title}
                      onClick={() => void remove(i.bookId)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              <div className="bk-tabs">
                <a className="bk-continue" href="#/books">
                  ← Tiếp tục mua sách
                </a>
                <button
                  disabled={clearing}
                  onClick={() => {
                    if (confirm('Xóa tất cả sách trong giỏ hàng?'))
                      void clearCart().then((r) =>
                        setMessage(
                          r.ok
                            ? 'Đã xóa tất cả sách.'
                            : r.message || 'Không thể xóa.',
                        ),
                      )
                  }}
                >
                  Xóa tất cả
                </button>
              </div>
            </div>
            <aside className="bk-commerce-summary">
              <VoucherBox voucher={voucher} enabled={selected.length > 0} />
              <h2>Tóm tắt đơn hàng</h2>
              <dl>
                <div>
                  <dt>Đã chọn</dt>
                  <dd>
                    {selected.reduce((sum, i) => sum + i.quantity, 0)} cuốn
                  </dd>
                </div>
                <div>
                  <dt>Tạm tính</dt>
                  <dd>{formatPriceVnd(subtotal)}</dd>
                </div>
                <div>
                  <dt>Giảm giá</dt>
                  <dd>{formatPriceVnd(discount)}</dd>
                </div>
                <div>
                  <dt>Phí vận chuyển</dt>
                  <dd>{fee === null ? 'Đang tải' : formatPriceVnd(fee)}</dd>
                </div>
              </dl>
              <div className="bk-total">
                <b>Tổng cộng</b>
                <strong>
                  {fee === null
                    ? '—'
                    : formatPriceVnd(subtotal + fee - discount)}
                </strong>
              </div>
              {message && (
                <p role="status" className="bk-notice">
                  {message}
                </p>
              )}
              {selected.length > 0 &&
              pendingBookIds.length === 0 &&
              !voucher.busy &&
              !voucher.needsApply &&
              !clearing ? (
                <a className="bk-primary" href={checkoutHref}>
                  Tiến hành thanh toán
                </a>
              ) : (
                <button className="bk-primary" disabled>
                  Chọn sách để thanh toán
                </button>
              )}
            </aside>
          </div>
        )}
      </div>
    </main>
  )
}
