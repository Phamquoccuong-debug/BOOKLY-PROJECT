import { useState } from 'react'
import { resolveMediaUrl } from '../../../config/api'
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
    <div className="flex gap-4 sm:gap-5 py-5 border-b border-[#D4D1C7] last:border-b-0">
      {/* Cover */}
      <a
        href={`#/books/${item.bookId}`}
        className="shrink-0 w-16 sm:w-20 aspect-[2/3] border border-[#111111] bg-[#1B1B1A] overflow-hidden flex items-end"
      >
        {item.coverImageUrl ? (
          <img
            src={resolveMediaUrl(item.coverImageUrl)}
            alt={item.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="p-2 text-[9px] font-bold uppercase leading-tight text-[#F8F8F5] line-clamp-3">
            {item.title}
          </span>
        )}
      </a>

      {/* Book Info */}
      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <a
              href={`#/books/${item.bookId}`}
              className="font-bold text-[#111111] hover:text-[#D9381E] transition-colors line-clamp-2 leading-snug text-sm sm:text-base"
            >
              {item.title}
            </a>
            {item.isbn && (
              <p className="font-mono text-[11px] text-[#555550] mt-0.5">ISBN {item.isbn}</p>
            )}
          </div>

          <span
            className={`shrink-0 px-2 py-0.5 font-mono text-[10px] font-bold uppercase border ${
              item.isAvailable
                ? 'border-[#111111] text-[#111111] bg-[#F8F8F5]'
                : 'border-[#D9381E] text-[#D9381E] bg-[#FDF4F3]'
            }`}
          >
            {item.isAvailable
              ? `Còn ${item.availableStock}`
              : isOutOfStock
                ? 'Hết hàng'
                : isInsufficient
                  ? `Chỉ còn ${item.availableStock}`
                  : 'Ngừng bán'}
          </span>
        </div>

        <p className="font-mono text-xs text-[#555550] tabular-nums">
          Đơn giá: {formatPriceVnd(item.unitPrice)}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="inline-flex items-center border border-[#111111] bg-white">
            <button
              type="button"
              onClick={() => void onUpdateQuantity(item.bookId, item.quantity - 1)}
              disabled={pending || item.quantity <= 1}
              aria-label="Giảm số lượng"
              className="w-8 h-8 flex items-center justify-center text-[#111111] hover:bg-[#F0EFEA] disabled:opacity-30 disabled:cursor-not-allowed font-mono font-bold cursor-pointer"
            >
              −
            </button>
            <input
              id={`cart-qty-${item.bookId}`}
              name={`qty-${item.bookId}`}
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
              className="w-12 h-8 text-center font-mono text-xs font-bold text-[#111111] border-x border-[#D4D1C7] focus:outline-hidden disabled:opacity-50"
            />
            <button
              type="button"
              onClick={() => void onUpdateQuantity(item.bookId, item.quantity + 1)}
              disabled={pending || item.quantity >= maxAllowed || isOutOfStock}
              aria-label="Tăng số lượng"
              className="w-8 h-8 flex items-center justify-center text-[#111111] hover:bg-[#F0EFEA] disabled:opacity-30 disabled:cursor-not-allowed font-mono font-bold cursor-pointer"
            >
              +
            </button>
          </div>

          <span className="font-mono text-sm sm:text-base font-bold text-[#111111] tabular-nums">
            {formatPriceVnd(item.lineTotal)}
          </span>
        </div>
      </div>

      {/* Remove */}
      <button
        type="button"
        onClick={() => void onRemove(item.bookId)}
        disabled={pending}
        aria-label={`Xóa ${item.title} khỏi giỏ hàng`}
        className="shrink-0 self-start font-mono text-xs font-bold text-[#6B6A65] hover:text-[#D9381E] disabled:opacity-40 px-1.5 py-1 cursor-pointer transition-colors"
        title="Xóa khỏi giỏ"
      >
        [×]
      </button>
    </div>
  )
}
