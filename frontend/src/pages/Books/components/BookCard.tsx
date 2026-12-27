import { FavoriteButton } from '../../../components/ui/FavoriteButton'
import { useState } from 'react'
import { resolveMediaUrl } from '../../../config/api'
import { useAuth } from '../../../context/useAuth'
import { useCart } from '../../../context/useCart'
import { formatPriceVnd } from '../../../services/bookService'
import type { BookListItem } from '../../../types/book'

export function BookCard({
  book,
}: {
  book: BookListItem
  indexNumber?: number
}) {
  const { user, status } = useAuth()
  const { addToCart, pendingBookIds } = useCart()
  const [message, setMessage] = useState('')
  const customer = status === 'authenticated' && user?.role === 'Customer'
  const staff =
    status === 'authenticated' &&
    (user?.role === 'Admin' || user?.role === 'Staff')
  const path = '#/books/' + book.id
  const add = async () => {
    if (!customer) {
      location.hash = '#/login?redirect=' + encodeURIComponent(path)
      return
    }
    const r = await addToCart(book.id, 1)
    setMessage(r.ok ? 'Đã thêm vào giỏ hàng' : r.message || 'Không thể thêm')
  }
  return (
    <article className="bk-book">
      <div className="bk-cover">
        <a href={path}>
          {book.coverImageUrl ? (
            <img src={resolveMediaUrl(book.coverImageUrl)} alt={book.title} />
          ) : (
            <div className="bk-cover-empty">{book.title}</div>
          )}
        </a>
        {!staff && <FavoriteButton bookId={book.id} />}
      </div>
      <a className="bk-book-title" href={path}>
        {book.title}
      </a>
      <p className="bk-author">{book.authors.join(', ') || 'Đang cập nhật'}</p>
      <div className="bk-price">
        <strong>{formatPriceVnd(book.price)}</strong>
      </div>
      <div className="bk-rating">
        <img src="/figma/0480ab6fa83b2fa5.svg" alt="" />
        <span>
          {book.reviewCount && book.averageRating != null
            ? book.averageRating.toFixed(1) +
              ' · ' +
              book.reviewCount +
              ' đánh giá'
            : 'Chưa có đánh giá'}
        </span>
      </div>
      {staff ? (
        <a className="bk-outline" href={path}>
          Xem chi tiết
        </a>
      ) : (
        <button
          className="bk-outline"
          disabled={
            book.availableStock <= 0 || pendingBookIds.includes(book.id)
          }
          onClick={() => void add()}
        >
          {book.availableStock <= 0
            ? 'Hết hàng'
            : pendingBookIds.includes(book.id)
              ? 'Đang thêm…'
              : 'Thêm vào giỏ'}
        </button>
      )}
      {message && (
        <p role="status" className="bk-feedback">
          {message}
        </p>
      )}
    </article>
  )
}
