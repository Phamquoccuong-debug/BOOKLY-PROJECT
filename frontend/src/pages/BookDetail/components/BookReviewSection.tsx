import { useEffect, useState } from 'react'
import { useAuth } from '../../../context/useAuth'
import { getReviews, type ReviewList } from '../../../services/reviewService'

export function BookReviewSection({ bookId }: { bookId: number }) {
  const { user, status } = useAuth()
  const isCustomer = status === 'authenticated' && user?.role === 'Customer'

  const [list, setList] = useState<ReviewList | null>(null)
  const [page, setPage] = useState(1)
  const [message, setMessage] = useState('')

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
  }, [bookId, page])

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
        <div className="bk-panel">Chưa có đánh giá nào cho cuốn sách này.</div>
      )}

      <p className="text-xs text-[#666666] mt-3">
        {isCustomer ? (
          <>
            Đã mua cuốn sách này? Bạn có thể gửi hoặc chỉnh sửa đánh giá trong{' '}
            <a
              href="#/orders"
              className="font-semibold text-[#B83A2E] underline underline-offset-2"
            >
              Lịch sử đơn hàng
            </a>
            .
          </>
        ) : (
          <>
            Đánh giá chỉ dành cho khách hàng đã hoàn tất đơn mua sách tại mục{' '}
            <a
              href={'#/login?redirect=' + encodeURIComponent('#/orders')}
              className="font-semibold text-[#B83A2E] underline underline-offset-2"
            >
              Lịch sử đơn hàng
            </a>
            .
          </>
        )}
      </p>
    </section>
  )
}
