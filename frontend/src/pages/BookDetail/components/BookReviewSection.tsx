import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../../../context/useAuth'
import {
  getReviews,
  getOwnReview,
  saveReview,
  deleteReview,
  type ReviewList,
  type OwnReview,
} from '../../../services/reviewService'
export function BookReviewSection({
  bookId,
  onChanged,
}: {
  bookId: number
  onChanged: () => void
}) {
  const { user, status } = useAuth(),
    customer = status === 'authenticated' && user?.role === 'Customer'
  const [list, setList] = useState<ReviewList | null>(null),
    [page, setPage] = useState(1),
    [own, setOwn] = useState<OwnReview | null>(null),
    [rating, setRating] = useState(5),
    [comment, setComment] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    [reload, setReload] = useState(0)
  useEffect(() => {
    let active = true
    void getReviews(bookId, page)
      .then((r) => {
        if (active) setList(r)
      })
      .catch((e) => {
        if (active) setMessage(String(e))
      })
    return () => {
      active = false
    }
  }, [bookId, page, reload])
  useEffect(() => {
    let active = true
    void (async () => {
      await Promise.resolve()
      if (!active) return
      setOwn(null)
      if (!customer) return
      try {
        const r = await getOwnReview(bookId)
        if (active) {
          setOwn(r)
          setRating(r.review?.rating || 5)
          setComment(r.review?.comment || '')
        }
      } catch (e) {
        if (active) setMessage(String(e))
      }
    })()
    return () => {
      active = false
    }
  }, [customer, user?.userId, bookId, reload])
  async function run(action: () => Promise<void>, success: string) {
    setBusy(true)
    setMessage('')
    try {
      await action()
      setReload((r) => r + 1)
      setPage(1)
      onChanged()
      setMessage(success)
    } catch (e) {
      setMessage(String(e))
    } finally {
      setBusy(false)
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    void run(
      () => saveReview(bookId, rating, comment),
      'Đã lưu đánh giá của bạn.',
    )
  }
  return (
    <section id="detail-reviews">
      <h2>Đánh giá sách</h2>
      {message && (
        <p role="status" className="bk-notice">
          {message}
        </p>
      )}
      {!list ? (
        <p>Đang tải đánh giá…</p>
      ) : list.totalCount ? (
        <>
          <p>
            <strong>★ {list.averageRating?.toFixed(1)} / 5</strong> ·{' '}
            {list.totalCount} đánh giá từ khách đã mua
          </p>
          {list.items.map((r, index) => (
            <article className="bk-panel" key={r.createdAt + index}>
              <strong>
                {'★'.repeat(r.rating)}
                {'☆'.repeat(5 - r.rating)}
              </strong>{' '}
              <span>Khách hàng đã mua</span>
              <p>{r.comment || 'Không có nhận xét.'}</p>
              <small>{new Date(r.updatedAt).toLocaleDateString('vi-VN')}</small>
            </article>
          ))}
          {list.totalPages > 1 && (
            <div className="bk-pagination">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Trước
              </button>
              <span>
                {page}/{list.totalPages}
              </span>
              <button
                disabled={page >= list.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Sau
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="bk-panel">Chưa có đánh giá được ghi nhận.</div>
      )}
      {customer ? (
        own?.eligible ? (
          <form className="bk-panel bk-form" onSubmit={submit}>
            <h3>{own.review ? 'Sửa đánh giá của bạn' : 'Viết đánh giá'}</h3>
            <label>
              Số sao
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} sao
                  </option>
                ))}
              </select>
            </label>
            <label>
              Nhận xét
              <textarea
                maxLength={1000}
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
            </label>
            <div className="bk-tabs">
              <button className="bk-primary" disabled={busy}>
                Lưu đánh giá
              </button>
              {own.review && (
                <button
                  className="bk-outline"
                  disabled={busy}
                  type="button"
                  onClick={() =>
                    void run(() => deleteReview(bookId), 'Đã xóa đánh giá.')
                  }
                >
                  Xóa
                </button>
              )}
            </div>
          </form>
        ) : own ? (
          <p>Chỉ khách hàng đã nhận và thanh toán sách mới có thể đánh giá.</p>
        ) : null
      ) : (
        <p>
          <a href={'#/login?redirect=' + encodeURIComponent(location.hash)}>
            Đăng nhập
          </a>{' '}
          để đánh giá sách đã mua.
        </p>
      )}
    </section>
  )
}
