import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { getMyOrderDetail } from '../../services/orderService'
import {
  deleteReview,
  getOwnReview,
  saveReview,
} from '../../services/reviewService'
import type { OrderItemDto } from '../../types/order'

interface ReviewBookEntry {
  bookId: number
  title: string
  existingRating: number | null
  existingComment: string
  unavailable: boolean
}

const STAR_LABELS: Record<number, string> = {
  1: 'Rất tệ',
  2: 'Chưa hài lòng',
  3: 'Bình thường',
  4: 'Hài lòng',
  5: 'Tuyệt vời',
}

interface OrderReviewModalProps {
  orderId: number
  orderCode: string
  /** Optional pre-loaded items (from OrderDetail); if omitted, modal loads order detail automatically. */
  initialItems?: OrderItemDto[]
  /** Optional bookId to focus immediately for rating/editing. */
  initialBookId?: number
  onClose: () => void
  onReviewUpdated?: () => void
}

export function OrderReviewModal({
  orderId,
  orderCode,
  initialItems,
  initialBookId,
  onClose,
  onReviewUpdated,
}: OrderReviewModalProps) {
  const [entries, setEntries] = useState<ReviewBookEntry[]>([])
  const [selectedBookId, setSelectedBookId] = useState<number | null>(
    initialBookId ?? null,
  )
  const [rating, setRating] = useState<number>(5)
  const [comment, setComment] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const selectEntry = useCallback((entry: ReviewBookEntry) => {
    setSelectedBookId(entry.bookId)
    setRating(entry.existingRating ?? 5)
    setComment(entry.existingComment)
    setError(null)
    setFeedback(null)
  }, [])

  const loadEntries = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      let sourceItems = initialItems
      if (!sourceItems) {
        const orderRes = await getMyOrderDetail(orderId)
        if (!orderRes.ok) {
          setError(orderRes.message)
          setLoading(false)
          return
        }
        sourceItems = orderRes.data.items
      }

      // Deduplicate books within the same order
      const uniqueBooks = new Map<number, string>()
      for (const item of sourceItems) {
        if (!uniqueBooks.has(item.bookId)) {
          uniqueBooks.set(item.bookId, item.bookTitleSnapshot)
        }
      }

      const loaded: ReviewBookEntry[] = await Promise.all(
        Array.from(uniqueBooks.entries()).map(async ([bookId, title]) => {
          try {
            const own = await getOwnReview(bookId)
            return {
              bookId,
              title,
              existingRating: own.review?.rating ?? null,
              existingComment: own.review?.comment ?? '',
              unavailable: !own.eligible,
            }
          } catch {
            return {
              bookId,
              title,
              existingRating: null,
              existingComment: '',
              unavailable: true,
            }
          }
        }),
      )

      setEntries(loaded)

      const preferred =
        (initialBookId
          ? loaded.find((e) => e.bookId === initialBookId)
          : undefined) ??
        loaded.find((e) => !e.unavailable && e.existingRating === null) ??
        loaded.find((e) => !e.unavailable) ??
        loaded[0]

      if (preferred) {
        setSelectedBookId(preferred.bookId)
        setRating(preferred.existingRating ?? 5)
        setComment(preferred.existingComment)
      }
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Không thể tải thông tin đánh giá của đơn hàng.',
      )
    } finally {
      setLoading(false)
    }
  }, [orderId, initialItems, initialBookId])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) void loadEntries()
    })
    return () => {
      active = false
    }
  }, [loadEntries])

  const activeEntry =
    entries.find((e) => e.bookId === selectedBookId) ?? null

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!activeEntry || activeEntry.unavailable || saving) return

    setSaving(true)
    setError(null)
    setFeedback(null)
    try {
      await saveReview(activeEntry.bookId, rating, comment.trim())
      setEntries((prev) =>
        prev.map((item) =>
          item.bookId === activeEntry.bookId
            ? {
                ...item,
                existingRating: rating,
                existingComment: comment.trim(),
              }
            : item,
        ),
      )
      setFeedback(`Đã lưu đánh giá cho "${activeEntry.title}".`)
      onReviewUpdated?.()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể lưu đánh giá lúc này.',
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!activeEntry || activeEntry.existingRating === null || saving) return

    setSaving(true)
    setError(null)
    setFeedback(null)
    try {
      await deleteReview(activeEntry.bookId)
      setEntries((prev) =>
        prev.map((item) =>
          item.bookId === activeEntry.bookId
            ? { ...item, existingRating: null, existingComment: '' }
            : item,
        ),
      )
      setRating(5)
      setComment('')
      setFeedback(`Đã xóa đánh giá của sách "${activeEntry.title}".`)
      onReviewUpdated?.()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể xóa đánh giá lúc này.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-review-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) onClose()
      }}
    >
      <div className="w-full max-w-2xl bg-white rounded-xl border border-[#E8E1D8] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E8E1D8] bg-[#FAF7F2] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B83A2E]">
              Đánh giá đơn hàng #{orderCode}
            </p>
            <h2
              id="order-review-modal-title"
              className="text-lg font-bold text-[#1E1E1E] mt-0.5 !m-0"
            >
              Chia sẻ cảm nhận về sách đã mua
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Đóng cửa sổ đánh giá"
            className="w-8 h-8 rounded-lg border border-[#E8E1D8] bg-white text-sm font-bold text-[#666666] hover:text-[#1E1E1E] hover:border-[#F65D4E] cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {loading ? (
            <div className="py-10 text-center text-sm text-[#666666]">
              Đang tải danh sách sách trong đơn hàng...
            </div>
          ) : entries.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#666666]">
              Không tìm thấy sản phẩm nào trong đơn hàng này.
            </div>
          ) : (
            <>
              {/* Book Selector Pills when order has multiple books */}
              {entries.length > 1 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#666666]">
                    Chọn sách muốn đánh giá ({entries.length} đầu sách)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {entries.map((entry) => {
                      const isActive = entry.bookId === selectedBookId
                      return (
                        <button
                          key={entry.bookId}
                          type="button"
                          onClick={() => selectEntry(entry)}
                          className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#FFF0ED] border-[#F65D4E] text-[#1E1E1E]'
                              : 'bg-[#FAF7F2] border-[#E8E1D8] text-[#374151] hover:border-[#F65D4E]/60'
                          }`}
                        >
                          <p className="text-xs font-bold line-clamp-1">
                            {entry.title}
                          </p>
                          <p className="text-[11px] mt-1">
                            {entry.unavailable ? (
                              <span className="text-[#8C847A]">
                                Không khả dụng để đánh giá
                              </span>
                            ) : entry.existingRating !== null ? (
                              <span className="font-semibold text-[#D97706]">
                                {'★'.repeat(entry.existingRating)}
                                {'☆'.repeat(5 - entry.existingRating)}{' '}
                                <span className="text-[#15803D]">
                                  (Đã đánh giá)
                                </span>
                              </span>
                            ) : (
                              <span className="text-[#B83A2E] font-medium">
                                Chưa đánh giá
                              </span>
                            )}
                          </p>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {feedback && (
                <div
                  role="status"
                  className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs sm:text-sm font-medium text-[#15803D]"
                >
                  {feedback}
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#F65D4E]/40 bg-[#FFF0ED] px-4 py-3 text-xs sm:text-sm font-medium text-[#B83A2E]"
                >
                  {error}
                </div>
              )}

              {activeEntry && (
                <div className="rounded-xl border border-[#E8E1D8] bg-[#FAF7F2]/60 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E1D8] pb-3">
                    <div>
                      <p className="text-xs text-[#666666]">Đang đánh giá sách</p>
                      <h3 className="text-base font-bold text-[#1E1E1E] !m-0">
                        {activeEntry.title}
                      </h3>
                    </div>
                    <a
                      href={`#/books/${activeEntry.bookId}`}
                      onClick={onClose}
                      className="text-xs font-semibold text-[#B83A2E] hover:underline"
                    >
                      Xem trang sách →
                    </a>
                  </div>

                  {activeEntry.unavailable ? (
                    <p className="text-sm text-[#666666]">
                      Cuốn sách này hiện tạm ẩn hoặc không còn khả dụng để gửi đánh giá.
                    </p>
                  ) : (
                    <form onSubmit={handleSave} className="space-y-4">
                      {/* Interactive 5-Star Selector */}
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-[#1E1E1E]">
                          Mức độ hài lòng
                        </label>
                        <div className="flex flex-wrap items-center gap-2">
                          <div
                            className="inline-flex items-center gap-1"
                            role="radiogroup"
                            aria-label="Chọn số sao đánh giá"
                          >
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                role="radio"
                                aria-checked={rating === star}
                                aria-label={`${star} sao - ${STAR_LABELS[star]}`}
                                onClick={() => setRating(star)}
                                className={`text-2xl leading-none px-1 py-0.5 transition-transform hover:scale-110 cursor-pointer ${
                                  star <= rating
                                    ? 'text-[#F59E0B]'
                                    : 'text-[#D1D5DB]'
                                }`}
                              >
                                ★
                              </button>
                            ))}
                          </div>
                          <span className="text-xs font-semibold text-[#B83A2E]">
                            {rating} sao — {STAR_LABELS[rating]}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="order-review-comment"
                          className="block text-xs font-semibold text-[#1E1E1E]"
                        >
                          Nhận xét của bạn (tùy chọn, tối đa 1000 ký tự)
                        </label>
                        <textarea
                          id="order-review-comment"
                          rows={4}
                          maxLength={1000}
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          placeholder="Chất lượng giấy in, nội dung sách, tốc độ giao hàng..."
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8E1D8] text-sm text-[#1E1E1E] focus:outline-hidden focus:border-[#F65D4E]"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div>
                          {activeEntry.existingRating !== null && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleDelete()}
                              className="px-3.5 py-2 rounded-xl border border-[#F65D4E]/40 bg-[#FFF0ED] text-xs font-semibold text-[#B83A2E] hover:bg-[#F65D4E] hover:text-white disabled:opacity-50 cursor-pointer transition-colors"
                            >
                              Xóa đánh giá
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="px-4 py-2 rounded-xl border border-[#E8E1D8] bg-white text-xs font-semibold text-[#1E1E1E] cursor-pointer"
                          >
                            Đóng
                          </button>
                          <button
                            type="submit"
                            disabled={saving}
                            className="px-5 py-2 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors"
                          >
                            {saving
                              ? 'Đang lưu...'
                              : activeEntry.existingRating !== null
                                ? 'Cập nhật đánh giá'
                                : 'Gửi đánh giá'}
                          </button>
                        </div>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
