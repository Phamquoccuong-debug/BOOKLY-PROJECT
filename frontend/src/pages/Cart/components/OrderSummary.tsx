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
  const canCheckout = false // Order Management / Checkout sẽ triển khai ở bước tiếp theo

  return (
    <div className="bg-white rounded-3xl border border-[#E8DFC9] p-6 sm:p-8 space-y-5 sticky top-24">
      <h2 className="text-lg font-black text-[#25272B] tracking-tight">
        Tóm tắt đơn hàng
        <span className="block text-xs font-semibold text-[#25272B]/50 tracking-normal mt-0.5">
          Order Summary
        </span>
      </h2>

      {/* Line items */}
      <div className="space-y-3 text-sm">
        <div className="flex justify-between items-center">
          <span className="text-[#25272B]/70 font-medium">Tổng số lượng</span>
          <span className="font-bold text-[#25272B]">{totalQuantity} cuốn</span>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-[#25272B]/70 font-medium">Tạm tính</span>
          <span className="font-bold text-[#25272B]">{formatPriceVnd(subtotal)}</span>
        </div>

        <div className="flex justify-between items-start">
          <span className="text-[#25272B]/70 font-medium">Phí vận chuyển</span>
          <span className="text-xs font-semibold text-[#25272B]/65 ml-4 text-right">
            Tính khi thanh toán
          </span>
        </div>

        <div className="pt-3 border-t border-[#E8DFC9] flex justify-between items-center">
          <span className="font-black text-[#25272B]">Tạm tính đơn hàng</span>
          <span className="text-xl font-black text-[#25272B]">
            {formatPriceVnd(subtotal)}
          </span>
        </div>
      </div>

      {hasUnavailableItems && !isEmpty && (
        <div
          role="alert"
          className="rounded-xl bg-[#F4775B]/15 border border-[#F4775B]/35 px-3.5 py-2.5 text-xs font-semibold text-[#C0421F]"
        >
          Một số sản phẩm trong giỏ hiện đã hết hàng hoặc vượt quá tồn kho khả dụng. Vui lòng cập
          nhật lại giỏ hàng trước khi thanh toán.
        </div>
      )}

      {/* Checkout CTA – disabled until Order Management is implemented */}
      <div className="space-y-3 pt-1">
        <button
          type="button"
          disabled={!canCheckout || isEmpty || hasUnavailableItems}
          className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-2xl bg-[#3457E5] text-white text-sm font-bold shadow-xs cursor-not-allowed opacity-60 select-none"
        >
          <span>Thanh toán</span>
        </button>

        <div className="bg-[#FFF8EF] rounded-xl border border-[#E8DFC9] p-3 text-center space-y-1">
          <p className="text-xs font-semibold text-[#25272B]">
            Chức năng đặt hàng (Checkout) đang được hoàn thiện
          </p>
          <p className="text-[11px] text-[#25272B]/65">
            Hệ thống quản lý đơn hàng và thanh toán sẽ được kích hoạt trong bước tiếp theo của
            Milestone 4.
          </p>
        </div>
      </div>
    </div>
  )
}
