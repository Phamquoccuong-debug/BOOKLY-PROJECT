import { useState } from 'react'
import { formatPriceVnd } from '../../../services/bookService'
import { MAX_CART_ITEM_QUANTITY, type CartItem as CartItemType } from '../../../types/cart'

interface CartItemProps {
  item: CartItemType
  pending: boolean
  onUpdateQuantity: (bookId: number, quantity: number) => Promise<void>
  onRemove: (bookId: number) => Promise<void>
}

export function CartItem({ item, pending, onUpdateQuantity, onRemove }: CartItemProps) {
  const [editingQty, setEditingQty] = useState<string | null>(null)
  const qtyInput = editingQty ?? String(item.quantity)

  const commitQuantityInput = () => {
    const trimmed = qtyInput.trim()
    setEditingQty(null)
    const parsed = Number(trimmed)
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_CART_ITEM_QUANTITY) {
      return
    }
    if (parsed !== item.quantity) {
      void onUpdateQuantity(item.bookId, parsed)
    }
  }

  const maxAllowed = Math.min(MAX_CART_ITEM_QUANTITY, Math.max(1, item.availableStock))
  const isOutOfStock = item.availableStock <= 0
  const isInsufficient = item.availableStock > 0 && item.quantity > item.availableStock

  return (
    <div className="flex gap-4 sm:gap-6 py-6 border-b border-[#E8DFC9] last:border-b-0">
      {/* Cover Image or Placeholder */}
      <a
        href={`#/books/${item.bookId}`}
        className="shrink-0 w-16 sm:w-20 aspect-[2/3] rounded-xl bg-[#FAF7F0] border border-[#E8DFC9] overflow-hidden flex items-end p-2 shadow-xs"
      >
        {item.coverImageUrl ? (
          <img
            src={item.coverImageUrl}
            alt={item.title}
            className="w-full h-full object-cover rounded-lg"
          />
        ) : (
          <span className="text-[9px] font-black uppercase tracking-wider leading-tight text-[#3457E5] line-clamp-3">
            {item.title}
          </span>
        )}
      </a>

      {/* Book Info */}
      <div className="flex-1 min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <a
              href={`#/books/${item.bookId}`}
              className="font-bold text-[#25272B] hover:text-[#3457E5] transition-colors line-clamp-2 leading-snug text-sm sm:text-base"
            >
              {item.title}
            </a>
            {item.isbn && (
              <p className="font-mono text-xs text-[#25272B]/55 mt-0.5">ISBN: {item.isbn}</p>
            )}
          </div>

          <span
            className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
              item.isAvailable
                ? 'bg-[#B9DDCC]/40 text-[#1B4332] border-[#2D6A4F]/25'
                : 'bg-[#F4775B]/15 text-[#C0421F] border-[#F4775B]/35'
            }`}
          >
            {item.isAvailable
              ? `Còn ${item.availableStock} cuốn`
              : isOutOfStock
                ? 'Hết hàng'
                : isInsufficient
                  ? `Chỉ còn ${item.availableStock} cuốn`
                  : 'Ngừng kinh doanh'}
          </span>
        </div>

        <p className="text-xs sm:text-sm font-semibold text-[#25272B]/75">
          Đơn giá: {formatPriceVnd(item.unitPrice)}
        </p>

        {/* Quantity + Line Total Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1.5">
          <div className="flex items-center gap-1 border border-[#E8DFC9] rounded-lg bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => void onUpdateQuantity(item.bookId, item.quantity - 1)}
              disabled={pending || item.quantity <= 1}
              aria-label="Giảm số lượng"
              className="w-8 h-8 flex items-center justify-center text-[#25272B] hover:bg-[#FFF8EF] disabled:opacity-30 disabled:cursor-not-allowed transition-colors text-lg font-bold cursor-pointer"
            >
              −
            </button>
            <input
              type="number"
              min={1}
              max={MAX_CART_ITEM_QUANTITY}
              value={qtyInput}
              onChange={(e) => setEditingQty(e.target.value)}
              onBlur={commitQuantityInput}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur()
                }
              }}
              disabled={pending}
              aria-label={`Số lượng ${item.title}`}
              className="w-12 h-8 text-center text-sm font-bold text-[#25272B] focus:outline-hidden disabled:opacity-50"
            />
            <button
              type="button"
              onClick={() => void onUpdateQuantity(item.bookId, item.quantity + 1)}
              disabled={pending || item.quantity >= maxAllowed || isOutOfStock}
              aria-label="Tăng số lượng"
              className="w-8 h-8 flex items-center justify-center text-[#25272B] hover:bg-[#FFF8EF] disabled:opacity-30 disabled:cursor-not-allowed transition-colors text-lg font-bold cursor-pointer"
            >
              +
            </button>
          </div>

          <div className="text-right">
            <span className="text-sm sm:text-base font-black text-[#25272B]">
              {formatPriceVnd(item.lineTotal)}
            </span>
          </div>
        </div>
      </div>

      {/* Remove button */}
      <button
        type="button"
        onClick={() => void onRemove(item.bookId)}
        disabled={pending}
        aria-label={`Xóa ${item.title} khỏi giỏ hàng`}
        className="shrink-0 self-start p-1.5 rounded-lg text-[#25272B]/40 hover:text-[#F4775B] hover:bg-[#F4775B]/10 disabled:opacity-40 transition-colors cursor-pointer"
        title="Xóa khỏi giỏ"
      >
        <svg
          className="w-4 h-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  )
}
