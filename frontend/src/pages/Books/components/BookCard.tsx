import { useState } from 'react'
import { useAuth } from '../../../context/useAuth'
import { useCart } from '../../../context/useCart'
import { formatPriceVnd } from '../../../services/bookService'
import type { BookListItem } from '../../../types/book'

interface BookCardProps {
  book: BookListItem
  indexNumber?: number
}

const SWISS_COVER_TONES = [
  'bg-[#1B1B1A] text-[#F8F8F5]',
  'bg-[#2C2C2A] text-[#F8F8F5]',
  'bg-[#22303C] text-[#F8F8F5]',
  'bg-[#332722] text-[#F8F8F5]',
] as const

export function BookCard({ book, indexNumber }: BookCardProps) {
  const { user, status: authStatus } = useAuth()
  const { addToCart, pendingBookIds } = useCart()
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const detailHref = `#/books/${book.id}`
  const coverTone = SWISS_COVER_TONES[book.id % SWISS_COVER_TONES.length]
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
    <article className="group bg-white border border-[#D4D1C7] hover:border-[#111111] transition-colors flex flex-col justify-between">
      <div>
        {/* Top Monospace Index & Stock Row */}
        <div className="px-3.5 py-2 border-b border-[#D4D1C7] flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider">
          <span className="text-[#555550]">
            {indexNumber !== undefined
              ? String(indexNumber).padStart(2, '0')
              : `#${String(book.id).padStart(3, '0')}`}
          </span>
          <span className={isOutOfStock ? 'text-[#D9381E] font-bold' : 'text-[#111111] font-semibold'}>
            {isOutOfStock ? 'HẾT HÀNG' : `CÒN ${book.availableStock}`}
          </span>
        </div>

        {/* Cover Frame */}
        <a
          href={detailHref}
          aria-label={`Xem chi tiết ${book.title}`}
          className="block p-3.5 bg-[#F0EFEA] border-b border-[#D4D1C7] focus:outline-hidden focus:ring-1 focus:ring-[#D9381E]"
        >
          <div className="w-full aspect-[2/3] overflow-hidden bg-[#1B1B1A]">
            {book.coverImageUrl ? (
              <img
                src={book.coverImageUrl}
                alt={book.title}
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
              />
            ) : (
              <div className={`w-full h-full p-4 flex flex-col justify-between ${coverTone}`}>
                <span className="font-mono text-[10px] uppercase tracking-widest text-white/60 truncate">
                  {book.categoryName}
                </span>
                <div className="space-y-2 my-auto">
                  <div className="w-6 h-0.5 bg-[#D9381E]" />
                  <h3 className="text-xs sm:text-sm font-bold leading-snug line-clamp-3">
                    {book.title}
                  </h3>
                  <p className="text-[11px] text-white/70 truncate">{authorsText}</p>
                </div>
                <div className="pt-2 border-t border-white/15 flex items-center justify-between font-mono text-[9px] text-white/55">
                  <span>BOOKLY</span>
                  <span>2:3</span>
                </div>
              </div>
            )}
          </div>
        </a>

        {/* Book Metadata */}
        <div className="p-3.5 space-y-1.5">
          <span className="block font-mono text-[10px] uppercase tracking-wider text-[#6B6A65] truncate">
            {book.categoryName}
          </span>
          <h3 className="text-sm font-bold text-[#111111] tracking-tight leading-snug line-clamp-2 min-h-[2.5rem]">
            <a
              href={detailHref}
              className="hover:text-[#D9381E] transition-colors focus:outline-hidden"
            >
              {book.title}
            </a>
          </h3>
          <p className="text-xs text-[#555550] truncate">{authorsText}</p>
        </div>
      </div>

      {/* Price & Actions */}
      <div className="px-3.5 pb-3.5 pt-3 border-t border-[#111111] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-sm sm:text-base font-bold text-[#111111] tabular-nums">
            {formatPriceVnd(book.price)}
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isStaffOrAdmin && (
              <button
                type="button"
                onClick={() => void handleQuickAdd()}
                disabled={isOutOfStock || isAdding}
                className="px-2.5 py-1.5 bg-[#111111] hover:bg-[#D9381E] text-white font-mono text-[11px] font-bold uppercase tracking-wider transition-colors disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                {isAdding ? '...' : isOutOfStock ? 'Hết' : '+ Giỏ'}
              </button>
            )}
            <a
              href={detailHref}
              className="px-2.5 py-1.5 border border-[#111111] bg-white hover:bg-[#111111] hover:text-white text-[#111111] font-mono text-[11px] font-bold uppercase tracking-wider transition-colors"
            >
              Xem
            </a>
          </div>
        </div>

        {feedback && (
          <p
            role="status"
            className={`font-mono text-[11px] font-semibold ${
              feedback.type === 'success' ? 'text-[#1F4E3D]' : 'text-[#D9381E]'
            }`}
          >
            {feedback.message}
          </p>
        )}
      </div>
    </article>
  )
}
