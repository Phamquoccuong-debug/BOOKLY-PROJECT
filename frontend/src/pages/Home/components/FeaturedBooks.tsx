import { useCallback, useEffect, useState } from 'react'
import { getPublicBooks } from '../../../services/bookService'
import type { BookListItem } from '../../../types/book'
import { BookCard } from '../../Books/components/BookCard'

export function FeaturedBooks() {
  const [books, setBooks] = useState<BookListItem[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const loadBooks = useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await getPublicBooks({ sort: 'title_asc', page: 1, pageSize: 4 })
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
      const res = await getPublicBooks({ sort: 'title_asc', page: 1, pageSize: 4 })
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
      id="featured"
      aria-labelledby="featured-heading"
      className="bg-[#F8F8F5] py-12 sm:py-16 border-b-[1.5px] border-[#111111]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#111111]">
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#555550]">
              02 / DANH MỤC A–Z
            </p>
            <h2
              id="featured-heading"
              className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-[#111111]"
            >
              Đầu sách tuyển chọn
            </h2>
          </div>

          <a
            href="#/books"
            className="font-mono text-xs font-bold uppercase tracking-wider text-[#111111] hover:text-[#D9381E] transition-colors shrink-0"
          >
            Xem tất cả &rarr;
          </a>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="border border-[#D4D1C7] bg-white p-4 space-y-4 animate-pulse"
                aria-hidden="true"
              >
                <div className="w-full aspect-[2/3] bg-[#E6E4DC]" />
                <div className="space-y-2">
                  <div className="h-3 w-1/3 bg-[#ECEAE3]" />
                  <div className="h-4 w-5/6 bg-[#E6E4DC]" />
                  <div className="h-3 w-1/2 bg-[#ECEAE3]" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="border-[1.5px] border-[#D9381E] bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <h3 className="text-sm font-bold uppercase text-[#111111]">
                Không thể tải danh sách sách
              </h3>
              <p className="text-xs text-[#555550]">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadBooks()}
              className="px-5 py-2.5 bg-[#111111] hover:bg-[#D9381E] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
            >
              Thử lại
            </button>
          </div>
        ) : books.length === 0 ? (
          <div className="border border-[#D4D1C7] bg-white p-10 text-center space-y-2">
            <h3 className="text-sm font-bold uppercase text-[#111111]">
              Hiện chưa có đầu sách nào đang hiển thị
            </h3>
            <p className="text-xs text-[#555550]">
              Các đầu sách sẽ tự động xuất hiện khi được mở bán trong cơ sở dữ liệu.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {books.map((book, idx) => (
              <BookCard key={book.id} book={book} indexNumber={idx + 1} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
