import { formatPriceVnd } from '../../services/bookService'
import type { useVoucherQuote } from './useVoucherQuote'

export function VoucherBox({
  voucher,
  enabled,
}: {
  voucher: ReturnType<typeof useVoucherQuote>
  enabled: boolean
}) {
  return (
    <div>
      <div className="bk-voucher">
        <input
          aria-label="Mã ưu đãi"
          placeholder="Nhập mã giảm giá"
          value={voucher.code}
          onChange={(e) => voucher.setCode(e.target.value)}
        />
        <button
          type="button"
          className="bk-outline"
          disabled={voucher.busy || !enabled || !voucher.code.trim()}
          onClick={voucher.apply}
        >
          {voucher.busy ? 'Đang kiểm tra…' : 'Áp dụng'}
        </button>
      </div>
      {voucher.code && (
        <button type="button" className="bk-foot-link" onClick={voucher.clear}>
          Bỏ mã
        </button>
      )}
      {voucher.message && (
        <p role="status" className="bk-notice">
          {voucher.message}
        </p>
      )}
      {voucher.quote && (
        <p>Giảm {formatPriceVnd(voucher.quote.discountAmount)}</p>
      )}
    </div>
  )
}
