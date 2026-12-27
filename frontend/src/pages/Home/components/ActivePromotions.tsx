import { useEffect, useState } from 'react'
import {
  getActivePromotions,
  type PublicPromotion,
} from '../../../services/promotionService'
import { formatPriceVnd } from '../../../services/bookService'
export function ActivePromotions() {
  const [items, setItems] = useState<PublicPromotion[]>([]),
    [loading, setLoading] = useState(true),
    [message, setMessage] = useState('')
  useEffect(() => {
    let live = true
    void getActivePromotions()
      .then((r) => {
        if (live) setItems(r)
      })
      .catch((e) => {
        if (live) setMessage(String(e))
      })
      .finally(() => {
        if (live) setLoading(false)
      })
    return () => {
      live = false
    }
  }, [])
  return (
    <section className="bk-section">
      <h2>Mã ưu đãi đang hoạt động</h2>
      {message && <p role="status">{message}</p>}
      {loading ? (
        <p>Đang tải ưu đãi…</p>
      ) : items.length ? (
        <div className="bk-coupons">
          {items.map((p) => (
            <article key={p.code}>
              <h3>{p.code}</h3>
              <p>
                Giảm{' '}
                {p.discountType === 'PERCENT'
                  ? p.discountValue + '%'
                  : formatPriceVnd(p.discountValue)}{' '}
                · Đơn từ {formatPriceVnd(p.minOrderAmount)}
              </p>
              <small>Đến {new Date(p.endAt).toLocaleDateString('vi-VN')}</small>
              <button
                type="button"
                className="bk-outline"
                onClick={() =>
                  void navigator.clipboard
                    .writeText(p.code)
                    .then(() => setMessage('Đã sao chép ' + p.code))
                    .catch(() => setMessage('Mã ưu đãi: ' + p.code))
                }
              >
                Sao chép mã
              </button>
            </article>
          ))}
        </div>
      ) : (
        <div className="bk-panel">
          Hiện chưa có chương trình ưu đãi đang hoạt động.
        </div>
      )}
    </section>
  )
}
