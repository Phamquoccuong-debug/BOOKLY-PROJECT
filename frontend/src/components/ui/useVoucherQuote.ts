import { useCallback, useEffect, useRef, useState } from 'react'
import {
  quotePromotion,
  type PromotionQuote,
} from '../../services/promotionService'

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
    const reqRef = request
    let active = true
    void (async () => {
      await Promise.resolve()
      if (!active) return
      setBusy(false)
      if (initialCode && enabled) await apply(initialCode)
    })()
    return () => {
      active = false
      reqRef.current++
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
