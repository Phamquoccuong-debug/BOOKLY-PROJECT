import { useCallback, useEffect, useState } from 'react'
import { getPublicBooks } from '../../../services/bookService'
import type { BookListItem } from '../../../types/book'
import { HomeBookCard } from './HomeBookCard'

export function NewArrivals() {
  const [books, setBooks] = useState<BookListItem[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const loadBooks = useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await getPublicBooks({ sort: 'newest', page: 1, pageSize: 4 })
    if (res.ok) {
      setBooks(res.data.items)
    } else {
      setError(res.message)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    let isMounted = true

    async function init() {
      setLoading(true)
      setError(null)
      const res = await getPublicBooks({ sort: 'newest', page: 1, pageSize: 4 })
      if (!isMounted) return
      if (res.ok) {
        setBooks(res.data.items)
      } else {
        setError(res.message)
      }
      setLoading(false)
    }

    void init()
    return () => {
      isMounted = false
    }
  }, [])

  return (
    <section
      id="new-arrivals"
      aria-labelledby="new-arrivals-heading"
      className="bg-[#FAF8F5] py-10 sm:py-12 border-y border-[#EAE2D6]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Section Header */}
        <div className="flex items-end justify-between gap-4 pb-3 border-b border-[#E5DDD2]">
          <div className="space-y-1">
            <h2
              id="new-arrivals-heading"
              className="font-serif text-2xl sm:text-[26px] font-bold text-[#1F2937] tracking-tight"
            >
              Sách mới phát hành
            </h2>
            <p className="text-sm text-[#4B5563]">
              Những đầu sách vừa được cập nhật vào hệ thống BOOKLY
            </p>
          </div>

          <a
            href="#/books"
            className="text-sm font-semibold text-[#B63A2E] hover:text-[#9E2E24] transition-colors shrink-0 inline-flex items-center gap-1"
          >
            <span>Xem tất cả</span>
            <span aria-hidden="true">&rarr;</span>
          </a>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-none border border-[#EAECEF] bg-white p-4 space-y-4 animate-pulse"
                aria-hidden="true"
              >
                <div className="w-full aspect-[2/3] rounded-none bg-[#F3F4F6]" />
                <div className="space-y-2">
                  <div className="h-3 w-1/3 rounded-none bg-[#F3F4F6]" />
                  <div className="h-4 w-5/6 rounded-none bg-[#E5E7EB]" />
                  <div className="h-3 w-1/2 rounded-none bg-[#F3F4F6]" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-none border border-[#F2CFCB] bg-[#FDF3F1] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[#9E2E24]">
                Không thể tải sách mới phát hành
              </h3>
              <p className="text-xs text-[#6B7280]">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadBooks()}
              className="px-4 py-2 rounded-none bg-[#B63A2E] hover:bg-[#9E2E24] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              Thử lại
            </button>
          </div>
        ) : books.length === 0 ? (
          <div className="rounded-none border border-[#EAECEF] bg-white p-10 text-center space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1F2937]">
              Hiện chưa có đầu sách mới nào
            </h3>
            <p className="text-xs text-[#6B7280]">
              Các đầu sách mới thêm vào hệ thống sẽ tự động hiển thị tại đây.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {books.map((book) => (
              <HomeBookCard key={book.id} book={book} badgeLabel="Mới" />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
