import { BookReviewSection } from './components/BookReviewSection'
import { BookPreviewModal } from './components/BookPreviewModal'
import { FavoriteButton } from '../../components/ui/FavoriteButton'
import { useEffect, useState } from 'react'
import { resolveMediaUrl } from '../../config/api'
import { useAuth } from '../../context/useAuth'
import { useCart } from '../../context/useCart'
import {
  formatPriceVnd,
  getPublicBooks,
  getPublicBookById,
} from '../../services/bookService'
import { MAX_CART_ITEM_QUANTITY } from '../../types/cart'
import type { BookDetail, BookListItem } from '../../types/book'
import { BookCard } from '../Books/components/BookCard'
export function BookDetailPage({ bookId }: { bookId: string }) {
  const { user, status } = useAuth()
  const { addToCart, pendingBookIds } = useCart()
  const [book, setBook] = useState<BookDetail | null>(null)
  const [related, setRelated] = useState<BookListItem[]>([])
  const [qty, setQty] = useState(1)
  const [tab, setTab] = useState('desc')
  const [msg, setMsg] = useState('')
  const [loading, setLoading] = useState(true)
  const [previewOpen, setPreviewOpen] = useState(false)
  const customer = status === 'authenticated' && user?.role === 'Customer'
  const staff = status === 'authenticated' && !customer
  useEffect(() => {
    let active = true
    void (async () => {
      await Promise.resolve()
      if (!active) return
      setLoading(true)
      setBook(null)
      setQty(1)
      const r = await getPublicBookById(Number(bookId))
      if (!active) return
      if (r.ok) {
        setBook(r.data)
        const b = await getPublicBooks({
          categoryId: r.data.categoryId,
          page: 1,
          pageSize: 12,
        })
        if (active && b.ok)
          setRelated(
            b.data.items.filter((x) => x.id !== Number(bookId)).slice(0, 5),
          )
      } else setMsg(r.message)
      if (active) setLoading(false)
    })()
    return () => {
      active = false
    }
  }, [bookId])
  if (loading)
    return <main className="bk-wrap bk-section">Đang tải thông tin sách…</main>
  if (!book)
    return (
      <main className="bk-wrap bk-section">
        <h1>Không tìm thấy sách</h1>
        <p>{msg}</p>
        <a className="bk-primary" href="#/books">
          Về danh mục
        </a>
      </main>
    )
  const path = '#/books/' + book.id
  async function add(buy: boolean) {
    if (!book) return
    if (!customer) {
      location.hash = '#/login?redirect=' + encodeURIComponent(path)
      return
    }
    const r = await addToCart(book.id, qty)
    setMsg(r.ok ? 'Đã thêm vào giỏ hàng' : r.message || 'Không thể thêm')
    if (r.ok && buy) location.hash = '#/cart'
  }
  return (
    <main className="bk-detail bk-wrap">
      <div className="bk-breadcrumb">
        <a href="#/">Trang chủ</a> /{' '}
        <a href={'#/books?category=' + book.categorySlug}>
          {book.categoryName}
        </a>{' '}
        / {book.title}
      </div>
      <div className="bk-detail-top">
        <div className="bk-detail-cover">
          {book.coverImageUrl ? (
            <img src={resolveMediaUrl(book.coverImageUrl)} alt={book.title} />
          ) : (
            book.title
          )}
        </div>
        <div className="bk-detail-info">
          <h1>{book.title}</h1>
          <p>{book.authors.map((x) => x.name).join(', ') || 'Đang cập nhật'}</p>
          <div className="bk-rating">
            <img src="/figma/0480ab6fa83b2fa5.svg" alt="" />
            {book.reviewCount && book.averageRating != null
              ? book.averageRating.toFixed(1) +
                ' · ' +
                book.reviewCount +
                ' đánh giá'
              : 'Chưa có đánh giá'}
          </div>
          <div className="bk-detail-price">
            <strong>{formatPriceVnd(book.price)}</strong>
          </div>
          <p
            className={book.availableStock > 0 ? 'bk-in-stock' : 'bk-out-stock'}
          >
            ●{' '}
            {book.availableStock > 0
              ? 'Còn hàng (' + book.availableStock + ')'
              : 'Hết hàng'}
          </p>
          <div className="bk-qty">
            <span>Số lượng</span>
            <div>
              <button
                aria-label="Giảm số lượng"
                onClick={() => setQty(Math.max(1, qty - 1))}
                disabled={qty <= 1}
              >
                −
              </button>
              <span>{qty}</span>
              <button
                aria-label="Tăng số lượng"
                onClick={() =>
                  setQty(
                    Math.min(
                      book.availableStock,
                      MAX_CART_ITEM_QUANTITY,
                      qty + 1,
                    ),
                  )
                }
                disabled={
                  qty >= Math.min(book.availableStock, MAX_CART_ITEM_QUANTITY)
                }
              >
                +
              </button>
            </div>
          </div>
          {!staff && (
            <div className="bk-detail-actions">
              <button
                className="bk-outline"
                disabled={
                  book.availableStock <= 0 || pendingBookIds.includes(book.id)
                }
                onClick={() => void add(false)}
              >
                Thêm vào giỏ
              </button>
              <button
                className="bk-primary"
                disabled={
                  book.availableStock <= 0 || pendingBookIds.includes(book.id)
                }
                onClick={() => void add(true)}
              >
                Mua ngay
              </button>
              <FavoriteButton bookId={book.id} className="bk-heart-inline" />
            </div>
          )}
          {(book.hasPreview || (book.previewPageCount ?? 0) > 0) && (
            <div style={{ marginTop: 12 }}>
              <button
                type="button"
                className="bk-outline"
                onClick={() => setPreviewOpen(true)}
              >
                📖 Đọc thử ({book.previewPageCount || 1} trang)
              </button>
            </div>
          )}
          <div className="bk-delivery">
            🚚 Phí vận chuyển được tính khi đặt hàng
          </div>
          {msg && (
            <p role="status" className="bk-notice">
              {msg}
            </p>
          )}
        </div>
      </div>
      <div className="bk-tabs detail-tabs">
        {[
          ['desc', 'Mô tả'],
          ['info', 'Thông tin chi tiết'],
          ['reviews', 'Đánh giá'],
        ].map(([k, label]) => (
          <button
            className={tab === k ? 'active' : ''}
            key={k}
            onClick={() => {
              setTab(k)
              document
                .getElementById('detail-' + k)
                ?.scrollIntoView({ behavior: 'smooth' })
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <section id="detail-desc">
        <p>{book.description || 'Đang cập nhật mô tả sách.'}</p>
      </section>
      <section id="detail-info">
        <h2>Thông tin chi tiết</h2>
        <table className="bk-detail-table">
          <tbody>
            {[
              ['Tác giả', book.authors.map((x) => x.name).join(', ')],
              ['ISBN', book.isbn],
              ['Nhà xuất bản', book.publisherName],
              ['Năm xuất bản', book.publicationYear],
              ['Số trang', book.pages],
            ].map(([k, v]) => (
              <tr key={k}>
                <th>{k}</th>
                <td>{v || 'Đang cập nhật'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <BookReviewSection
        bookId={book.id}
        onChanged={() =>
          void getPublicBookById(book.id).then((r) => {
            if (r.ok) setBook(r.data)
          })
        }
      />
      <section>
        <div className="bk-section-title">
          <h2>Sách liên quan</h2>
        </div>
        <div className="bk-grid">
          {related.map((b) => (
            <BookCard book={b} key={b.id} />
          ))}
        </div>
      </section>
      {previewOpen && (
        <BookPreviewModal
          bookId={book.id}
          bookTitle={book.title}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </main>
  )
}
