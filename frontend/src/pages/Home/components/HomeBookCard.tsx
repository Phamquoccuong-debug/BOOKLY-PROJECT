import { useState } from 'react'
import { useAuth } from '../../../context/useAuth'
import { useCart } from '../../../context/useCart'
import { formatPriceVnd } from '../../../services/bookService'
import type { BookListItem } from '../../../types/book'

interface HomeBookCardProps {
  book: BookListItem
  badgeLabel?: string
}

const COVER_FALLBACK_TONES = [
  'bg-[#8C332B] text-[#FAF5EE]',
  'bg-[#2F3E46] text-[#FAF5EE]',
  'bg-[#4A3B32] text-[#FAF5EE]',
  'bg-[#2C4257] text-[#FAF5EE]',
] as const

export function HomeBookCard({ book, badgeLabel }: HomeBookCardProps) {
  const { user, status: authStatus } = useAuth()
  const { addToCart, pendingBookIds } = useCart()
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  )

  const detailHref = `#/books/${book.id}`
  const fallbackTone = COVER_FALLBACK_TONES[book.id % COVER_FALLBACK_TONES.length]
  const authorsText =
    book.authors.length > 0 ? book.authors.join(', ') : 'Đang cập nhật tác giả'
  const isOutOfStock = book.availableStock <= 0
  const isStaffOrAdmin =
    authStatus === 'authenticated' && (user?.role === 'Staff' || user?.role === 'Admin')
  const isCustomer = authStatus === 'authenticated' && user?.role === 'Customer'
  const isAdding = pendingBookIds.includes(book.id)

  const handleQuickAdd = async () => {
    if (isOutOfStock || isAdding || isStaffOrAdmin) return
    setFeedback(null)

    if (!isCustomer) {
      window.location.hash = `#/login?redirect=${encodeURIComponent(detailHref)}`
      return
    }

    const res = await addToCart(book.id, 1)
    if (res.ok) {
      setFeedback({ type: 'success', message: 'Đã thêm vào giỏ hàng' })
    } else {
      setFeedback({ type: 'error', message: res.message || 'Không thể thêm vào giỏ' })
    }
  }

  return (
    <article className="group bg-white rounded-none border border-[#E5DDD2] hover:border-[#B63A2E] transition-colors duration-200 flex flex-col justify-between overflow-hidden">
      <div>
        {/* Book Cover Stage */}
        <a
          href={detailHref}
          aria-label={`Xem chi tiết ${book.title}`}
          className="relative block p-4 sm:p-5 bg-[#F7F3EC] border-b border-[#EFE8DD]"
        >
          {/* Optional Top Badge */}
          {isOutOfStock ? (
            <span className="absolute top-3 left-3 z-10 px-2.5 py-0.5 rounded-none bg-[#374151] text-white text-[11px] font-semibold">
              Hết hàng
            </span>
          ) : badgeLabel ? (
            <span className="absolute top-3 left-3 z-10 px-2.5 py-0.5 rounded-none bg-[#B63A2E] text-white text-[11px] font-semibold">
              {badgeLabel}
            </span>
          ) : null}

          <div className="w-full max-w-[168px] mx-auto aspect-[2/3] rounded-none overflow-hidden border border-[#DDD3C5] bg-[#2F3E46]">
            {book.coverImageUrl ? (
              <img
                src={book.coverImageUrl}
                alt={book.title}
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
              />
            ) : (
              <div className={`w-full h-full p-4 flex flex-col justify-between ${fallbackTone}`}>
                <span className="text-[10px] uppercase tracking-wider text-white/75 truncate">
                  {book.categoryName}
                </span>
                <div className="space-y-1.5 my-auto">
                  <div className="w-6 h-0.5 bg-white/50" />
                  <p className="font-serif text-xs sm:text-sm font-bold leading-snug line-clamp-3">
                    {book.title}
                  </p>
                  <p className="text-[11px] text-white/75 truncate">{authorsText}</p>
                </div>
                <span className="text-[10px] font-semibold tracking-wide text-white/70">
                  BOOKLY
                </span>
              </div>
            )}
          </div>
        </a>

        {/* Book Info */}
        <div className="p-4 pb-2 space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9E2E24] truncate">
            {book.categoryName}
          </p>
          <h3 className="text-sm sm:text-[15px] font-bold text-[#1F2937] leading-snug line-clamp-2 min-h-[2.6rem]">
            <a href={detailHref} className="hover:text-[#B63A2E] transition-colors">
              {book.title}
            </a>
          </h3>
          <p className="text-xs text-[#4B5563] truncate">{authorsText}</p>
        </div>
      </div>

      {/* Price & Outline Action Button */}
      <div className="p-4 pt-2 space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-base font-bold text-[#1F2937] tabular-nums">
            {formatPriceVnd(book.price)}
          </span>
          {!isOutOfStock && (
            <span className="text-[11px] font-medium text-[#15803D] tabular-nums">
              Còn {book.availableStock}
            </span>
          )}
        </div>

        {!isStaffOrAdmin ? (
          <button
            type="button"
            onClick={() => void handleQuickAdd()}
            disabled={isOutOfStock || isAdding}
            className="w-full py-2 px-3 rounded-none border border-[#B63A2E] bg-white text-[#B63A2E] hover:bg-[#B63A2E] hover:text-white active:bg-[#82231C] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:border-[#D1D5DB] disabled:text-[#9CA3AF] disabled:bg-[#F9FAFB] disabled:cursor-not-allowed cursor-pointer"
          >
            <svg
              className="w-4 h-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="8" cy="21" r="1" />
              <circle cx="19" cy="21" r="1" />
              <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
            </svg>
            <span>{isAdding ? 'Đang thêm...' : isOutOfStock ? 'Tạm hết hàng' : 'Thêm vào giỏ'}</span>
          </button>
        ) : (
          <a
            href={detailHref}
            className="w-full py-2 px-3 rounded-none border border-[#E5E7EB] bg-white text-[#374151] hover:border-[#B63A2E] hover:text-[#B63A2E] text-xs sm:text-sm font-semibold inline-flex items-center justify-center transition-colors"
          >
            Xem chi tiết
          </a>
        )}

        {feedback && (
          <p
            role="status"
            className={`text-xs font-medium text-center ${
              feedback.type === 'success' ? 'text-[#15803D]' : 'text-[#B63A2E]'
            }`}
          >
            {feedback.message}
          </p>
        )}
      </div>
    </article>
  )
}
