import { useCallback, useEffect, useRef, useState } from 'react'
import {
  quotePromotion,
  type PromotionQuote,
} from '../../services/promotionService'
import { formatPriceVnd } from '../../services/bookService'

export function useVoucherQuote(
  ids: number[],
  subtotal: number,
  enabled: boolean,
  initialCode = '',
) {
  const key = ids.join(',') + ':' + subtotal
  const [code, setCode] = useState(initialCode),
    [result, setResult] = useState<{
      key: string
      quote: PromotionQuote
    } | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('')
  const request = useRef(0)
  const apply = useCallback(
    async (value: string) => {
      if (!enabled || !value.trim()) return
      const n = ++request.current
      setBusy(true)
      setMessage('')
      setResult(null)
      try {
        const selected = key
          .split(':')[0]
          .split(',')
          .filter(Boolean)
          .map(Number)
        const quote = await quotePromotion(value.trim(), selected)
        if (n !== request.current) return
        if (quote.subtotal !== subtotal)
          throw Error(
            'Giá giỏ hàng đã thay đổi. Vui lòng làm mới và áp dụng lại mã.',
          )
        setCode(quote.code)
        setResult({ key, quote })
        setMessage('Đã áp dụng mã ' + quote.code)
      } catch (e) {
        if (n === request.current) setMessage(String(e))
      } finally {
        if (n === request.current) setBusy(false)
      }
    },
    [enabled, key, subtotal],
  )
  useEffect(() => {
    setBusy(false)
    if (initialCode && enabled) void apply(initialCode)
    return () => {
      request.current++
    }
  }, [initialCode, enabled, apply])
  const quote =
    result?.key === key && result.quote.code === code.trim().toUpperCase()
      ? result.quote
      : null
  const clear = () => {
    request.current++
    setBusy(false)
    setCode('')
    setResult(null)
    setMessage('')
  }
  return {
    code,
    setCode: (s: string) => {
      request.current++
      setBusy(false)
      setCode(s)
      setResult(null)
      setMessage('')
    },
    quote,
    busy,
    message,
    apply: () => void apply(code),
    clear,
    needsApply: Boolean(code.trim()) && !quote,
  }
}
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
