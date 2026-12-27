import { useEffect, useState } from 'react'
import { resolveMediaUrl } from '../../../config/api'
import {
  getPublicBookPreview,
  type BookPreviewPage,
} from '../../../services/previewService'

interface BookPreviewModalProps {
  bookId: number
  bookTitle: string
  onClose: () => void
}

export function BookPreviewModal({
  bookId,
  bookTitle,
  onClose,
}: BookPreviewModalProps) {
  const [pages, setPages] = useState<BookPreviewPage[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void (async () => {
      await Promise.resolve()
      if (!active) return
      setLoading(true)
      setError(null)
      try {
        const res = await getPublicBookPreview(bookId)
        if (!active) return
        setPages(res.pages)
        setCurrentIndex(0)
      } catch (e) {
        if (!active) return
        setError(
          e instanceof Error
            ? e.message
            : 'Không thể tải nội dung đọc thử lúc này.',
        )
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [bookId])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      } else if (event.key === 'ArrowLeft') {
        setCurrentIndex((prev) => Math.max(0, prev - 1))
      } else if (event.key === 'ArrowRight') {
        setCurrentIndex((prev) =>
          pages.length > 0 ? Math.min(pages.length - 1, prev + 1) : 0,
        )
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, pages.length])

  const currentPage = pages[currentIndex] ?? null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-preview-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-3xl max-h-[92vh] bg-[#FFFDF9] border border-[#E6DFD3] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-[#E6DFD3] bg-[#FAF6EE] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B63A2E]">
              Đọc thử sách
            </p>
            <h2
              id="book-preview-modal-title"
              className="text-base sm:text-lg font-bold text-[#1F2937] truncate mt-0.5"
            >
              {bookTitle}
            </h2>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {pages.length > 0 && (
              <span className="text-xs font-semibold text-[#4B5563] tabular-nums">
                Trang {currentIndex + 1} / {pages.length}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ đọc thử"
              className="w-8 h-8 flex items-center justify-center border border-[#D8CFC0] bg-white text-[#1F2937] hover:border-[#B63A2E] hover:text-[#B63A2E] cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-9 py-6 sm:py-8">
          {loading ? (
            <div className="py-16 text-center text-sm text-[#6B7280]">
              Đang tải trang đọc thử...
            </div>
          ) : error ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-semibold text-[#B63A2E]">{error}</p>
            </div>
          ) : !currentPage ? (
            <div className="py-14 text-center space-y-2">
              <p className="text-sm font-semibold text-[#374151]">
                Cuốn sách này hiện chưa có trang đọc thử.
              </p>
            </div>
          ) : (
            <article className="space-y-6">
              {currentPage.title && (
                <h3 className="text-lg sm:text-xl font-bold text-[#1F2937] border-b border-[#EFE8DC] pb-3">
                  {currentPage.title}
                </h3>
              )}

              {currentPage.imageUrl && (
                <div className="bg-[#F6F1E7] border border-[#E6DFD3] p-3 flex justify-center">
                  <img
                    src={resolveMediaUrl(currentPage.imageUrl)}
                    alt={
                      currentPage.title ||
                      `Trang đọc thử ${currentPage.pageNumber} - ${bookTitle}`
                    }
                    className="max-h-[60vh] w-auto max-w-full object-contain"
                  />
                </div>
              )}

              {currentPage.content && (
                <div className="font-serif text-[15px] sm:text-[17px] leading-[1.9] text-[#222222] whitespace-pre-line">
                  {currentPage.content}
                </div>
              )}
            </article>
          )}
        </div>

        {/* Footer Controls */}
        {!loading && !error && pages.length > 0 && (
          <div className="px-5 sm:px-7 py-3.5 border-t border-[#E6DFD3] bg-[#FAF6EE] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              disabled={currentIndex <= 0}
              className="px-4 py-2 border border-[#D8CFC0] bg-white text-xs font-bold text-[#1F2937] hover:border-[#B63A2E] hover:text-[#B63A2E] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              ← Trang trước
            </button>

            <div className="flex items-center gap-1.5" role="tablist" aria-label="Chọn trang đọc thử">
              {pages.map((p, idx) => (
                <button
                  key={p.id || idx}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`Trang ${idx + 1}`}
                  aria-current={idx === currentIndex ? 'page' : undefined}
                  className={`w-8 h-8 text-xs font-bold border cursor-pointer transition-colors ${
                    idx === currentIndex
                      ? 'bg-[#B63A2E] text-white border-[#B63A2E]'
                      : 'bg-white text-[#374151] border-[#D8CFC0] hover:border-[#B63A2E]'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                setCurrentIndex((prev) => Math.min(pages.length - 1, prev + 1))
              }
              disabled={currentIndex >= pages.length - 1}
              className="px-4 py-2 border border-[#D8CFC0] bg-white text-xs font-bold text-[#1F2937] hover:border-[#B63A2E] hover:text-[#B63A2E] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Trang sau →
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
