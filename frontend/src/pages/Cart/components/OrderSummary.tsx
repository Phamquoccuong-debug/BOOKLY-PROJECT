import { formatPriceVnd } from '../../../services/bookService'

interface OrderSummaryProps {
  totalQuantity: number
  subtotal: number
  isEmpty: boolean
  hasUnavailableItems: boolean
}

export function OrderSummary({
  totalQuantity,
  subtotal,
  isEmpty,
  hasUnavailableItems,
}: OrderSummaryProps) {
  const canCheckout = !isEmpty && !hasUnavailableItems

  return (
    <div className="bg-white border-[1.5px] border-[#111111] sticky top-24">
      <div className="px-6 py-4 border-b border-[#111111] bg-[#F0EFEA]">
        <h2 className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#111111]">
          Tóm tắt đơn hàng
        </h2>
      </div>

      <div className="p-6 space-y-5">
        <div className="space-y-3 text-sm">
          <div className="flex justify-between items-center">
            <span className="text-[#555550]">Tổng số lượng</span>
            <span className="font-mono font-bold text-[#111111] tabular-nums">
              {totalQuantity} cuốn
            </span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-[#555550]">Tạm tính</span>
            <span className="font-mono font-bold text-[#111111] tabular-nums">
              {formatPriceVnd(subtotal)}
            </span>
          </div>

          <div className="flex justify-between items-start">
            <span className="text-[#555550]">Phí vận chuyển</span>
            <span className="text-xs text-[#555550] ml-4 text-right">
              Tính theo cấu hình khi thanh toán
            </span>
          </div>

          <div className="pt-4 border-t-[1.5px] border-[#111111] flex justify-between items-baseline">
            <span className="text-xs font-bold uppercase tracking-wider text-[#111111]">
              Tạm tính đơn hàng
            </span>
            <span className="font-mono text-xl font-bold text-[#111111] tabular-nums">
              {formatPriceVnd(subtotal)}
            </span>
          </div>
        </div>

        {hasUnavailableItems && !isEmpty && (
          <div
            role="alert"
            className="border border-[#D9381E] bg-[#FDF4F3] px-3.5 py-2.5 text-xs text-[#D9381E] font-medium"
          >
            Một số sản phẩm trong giỏ hiện đã hết hàng hoặc vượt quá tồn kho khả dụng. Vui lòng cập nhật lại giỏ hàng trước khi thanh toán.
          </div>
        )}

        <div className="pt-1">
          {canCheckout ? (
            <a
              href="#/checkout"
              className="block w-full text-center py-3.5 px-6 bg-[#D9381E] hover:bg-[#111111] text-white font-mono text-xs font-bold uppercase tracking-[0.14em] transition-colors"
            >
              Tiến hành thanh toán &rarr;
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="w-full py-3.5 px-6 bg-[#D9381E] text-white font-mono text-xs font-bold uppercase tracking-[0.14em] cursor-not-allowed opacity-40 select-none"
            >
              Tiến hành thanh toán
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
