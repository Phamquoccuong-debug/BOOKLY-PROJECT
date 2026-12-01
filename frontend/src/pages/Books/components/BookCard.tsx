import { useState } from 'react'
import { useAuth } from '../../../context/useAuth'
import { useCart } from '../../../context/useCart'
import { formatPriceVnd } from '../../../services/bookService'
import type { BookListItem } from '../../../types/book'

interface BookCardProps {
  book: BookListItem
}

const COVER_PALETTE = [
  { bg: 'bg-[#3457E5]', accent: '#F5D66B' },
  { bg: 'bg-[#25272B]', accent: '#B9DDCC' },
  { bg: 'bg-[#F4775B]', accent: '#FFF8EF' },
  { bg: 'bg-[#2D6A4F]', accent: '#F5D66B' },
] as const

export function BookCard({ book }: BookCardProps) {
  const { user, status: authStatus } = useAuth()
  const { addToCart, pendingBookIds } = useCart()
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const detailHref = `#/books/${book.id}`
  const palette = COVER_PALETTE[book.id % COVER_PALETTE.length]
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
      setFeedback({ type: 'success', message: 'Đã thêm vào giỏ' })
    } else {
      setFeedback({ type: 'error', message: res.message || 'Không thể thêm' })
    }
  }

  return (
    <article className="group bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:border-[#3457E5]/35 hover:shadow-xs">
      <div>
        {/* Book Cover Container with standard 2:3 ratio (Clickable) */}
        <a
          href={detailHref}
          className="block relative w-full aspect-[2/3] mb-4 rounded-xl overflow-hidden bg-[#FAF7F0] border border-[#E8DFC9]/70 flex flex-col justify-between p-3.5 sm:p-4 border-l-4 border-l-[#25272B]/20 focus:outline-hidden focus:ring-2 focus:ring-[#3457E5]/40 transition-transform group-hover:scale-[1.01]"
          aria-label={`Xem chi tiết ${book.title}`}
        >
          {book.coverImageUrl ? (
            <img
              src={book.coverImageUrl}
              alt={book.title}
              className="w-full h-full object-cover rounded-lg"
            />
          ) : (
            <>
              {/* Top Stock & Category Badge */}
              <div className="flex items-start justify-between gap-1.5">
                <span
                  className={`inline-block text-[10px] font-extrabold tracking-wider uppercase px-2 py-0.5 rounded-md border ${
                    isOutOfStock
                      ? 'bg-[#F4775B]/15 text-[#C0421F] border-[#F4775B]/30'
                      : 'bg-[#B9DDCC]/40 text-[#1B4332] border-[#2D6A4F]/25'
                  }`}
                >
                  {isOutOfStock ? 'Hết hàng' : `Còn ${book.availableStock}`}
                </span>
                <span className="text-[10px] text-[#25272B]/60 font-medium truncate max-w-[90px]">
                  {book.categoryName}
                </span>
              </div>

              {/* Editorial Placeholder Cover */}
              <div className="my-auto space-y-1.5 py-2">
                <div
                  className={`w-full h-20 sm:h-24 rounded-lg ${palette.bg} p-2.5 flex flex-col justify-end border border-white/20`}
                >
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider block"
                    style={{ color: palette.accent }}
                  >
                    BOOKLY PRESS
                  </span>
                  <div className="w-5 h-0.5 bg-white/40 my-1" />
                  <span className="text-[8px] text-white/80 italic">
                    Ấn bản tiêu chuẩn
                  </span>
                </div>

                <h3 className="text-xs sm:text-sm font-bold text-[#25272B] leading-tight line-clamp-2 pt-1 group-hover:text-[#3457E5] transition-colors">
                  {book.title}
                </h3>
              </div>

              {/* Bottom Placeholder Label */}
              <div className="pt-1.5 border-t border-[#E8DFC9]/70 flex items-center justify-between text-[8px] sm:text-[9px] text-[#25272B]/50 font-mono">
                <span>BOOKLY</span>
                <span>2:3</span>
              </div>
            </>
          )}
        </a>

        {/* Book Information */}
        <div className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#3457E5] block truncate">
            {book.categoryName}
          </span>
          <h3 className="text-sm sm:text-base font-extrabold text-[#25272B] tracking-tight leading-snug line-clamp-2">
            <a
              href={detailHref}
              className="hover:text-[#3457E5] hover:underline transition-colors focus:outline-hidden"
            >
              {book.title}
            </a>
          </h3>
          <p className="text-xs text-[#25272B]/70 font-medium truncate">
            {authorsText}
          </p>
        </div>
      </div>

      {/* Price & Action Button */}
      <div className="pt-4 mt-3 border-t border-[#E8DFC9]/60 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-base sm:text-lg font-black text-[#25272B]">
            {formatPriceVnd(book.price)}
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isStaffOrAdmin && (
              <button
                type="button"
                onClick={() => void handleQuickAdd()}
                disabled={isOutOfStock || isAdding}
                className="px-2.5 py-1.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs font-bold transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                {isAdding ? 'Đang thêm...' : isOutOfStock ? 'Hết hàng' : '+ Giỏ'}
              </button>
            )}
            <a
              href={detailHref}
              className="px-2.5 py-1.5 rounded-xl border border-[#E8DFC9] hover:border-[#3457E5] bg-white text-[#25272B] text-xs font-semibold hover:text-[#3457E5] transition-colors"
            >
              Chi tiết
            </a>
          </div>
        </div>

        {feedback && (
          <p
            role="status"
            className={`text-[11px] font-semibold ${
              feedback.type === 'success' ? 'text-[#1B4332]' : 'text-[#C0421F]'
            }`}
          >
            {feedback.message}
          </p>
        )}
      </div>
    </article>
  )
}
