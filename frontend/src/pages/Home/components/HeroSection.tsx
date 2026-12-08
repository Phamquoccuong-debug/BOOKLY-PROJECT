import { useEffect, useState, type FormEvent } from 'react'
import { formatPriceVnd, getPublicBooks } from '../../../services/bookService'
import type { BookListItem } from '../../../types/book'

export function HeroSection() {
  const [books, setBooks] = useState<BookListItem[]>([])
  const [totalCount, setTotalCount] = useState<number>(0)
  const [loading, setLoading] = useState<boolean>(true)
  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    let isMounted = true

    async function loadHeroBooks() {
      setLoading(true)
      const res = await getPublicBooks({ sort: 'newest', page: 1, pageSize: 2 })
      if (!isMounted) return
      if (res.ok) {
        setBooks(res.data.items)
        setTotalCount(res.data.totalCount)
      } else {
        setBooks([])
        setTotalCount(0)
      }
      setLoading(false)
    }

    void loadHeroBooks()
    return () => {
      isMounted = false
    }
  }, [])

  const handleHeroSearch = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = searchTerm.trim()
    window.location.hash = trimmed
      ? `#/books?search=${encodeURIComponent(trimmed)}`
      : '#/books'
  }

  return (
    <section aria-labelledby="hero-heading" className="bg-[#F8F8F5] border-b-[1.5px] border-[#111111]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT COLUMN: Swiss Display Headline + Live Search */}
          <div className="lg:col-span-7 py-10 sm:py-14 lg:py-16 lg:pr-10 lg:border-r-[1.5px] lg:border-[#111111] flex flex-col justify-between gap-10">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.16em] text-[#555550]">
              <span>INDEX 00 / HIỆU SÁCH TRỰC TUYẾN</span>
              {!loading && <span className="tabular-nums">{totalCount} ĐẦU SÁCH</span>}
            </div>

            <div className="space-y-5">
              <h1
                id="hero-heading"
                className="text-4xl sm:text-5xl lg:text-[56px] font-black uppercase text-[#111111] tracking-[-0.03em] leading-[1.04]"
              >
                Đọc rõ.
                <br />
                Chọn đúng.
                <br />
                Đặt nhanh.
              </h1>

              <p className="text-sm sm:text-base text-[#444440] max-w-lg leading-relaxed">
                Tra cứu trực tiếp đầu sách, tác giả và tồn kho khả dụng theo thời gian thực tại BOOKLY.
              </p>
            </div>

            <div className="space-y-4">
              <form onSubmit={handleHeroSearch} className="flex flex-col sm:flex-row items-stretch">
                <input
                  id="hero-search"
                  name="heroSearch"
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Tìm theo tên sách, tác giả, mã ISBN..."
                  aria-label="Tìm kiếm đầu sách trên trang chủ"
                  className="flex-1 px-4 py-3.5 text-sm bg-white text-[#111111] placeholder:text-[#6B6A65] border-[1.5px] border-[#111111] rounded-none focus:outline-hidden focus:border-[#D9381E]"
                />
                <button
                  type="submit"
                  className="px-7 py-3.5 bg-[#D9381E] hover:bg-[#111111] text-white text-xs font-mono font-bold uppercase tracking-[0.14em] border-[1.5px] border-[#111111] sm:border-l-0 transition-colors cursor-pointer"
                >
                  Tìm kiếm
                </button>
              </form>

              <div className="pt-3 border-t border-[#D4D1C7] flex flex-wrap items-center justify-between gap-3 font-mono text-[11px] uppercase tracking-wider text-[#555550]">
                <span>GIAO HÀNG TOÀN QUỐC • COD &amp; VNPAY</span>
                <a
                  href="#/books"
                  className="font-bold text-[#111111] hover:text-[#D9381E] transition-colors"
                >
                  MỤC LỤC SÁCH &rarr;
                </a>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Framed Latest Real Editions (Straight Swiss Grid) */}
          <div className="lg:col-span-5 py-10 lg:py-12 lg:pl-10 flex flex-col justify-between gap-6 border-t-[1.5px] lg:border-t-0 border-[#111111]">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.16em] text-[#555550]">
              <span>00 / MỚI CẬP NHẬT</span>
              <span>TRỰC TIẾP TỪ KHO</span>
            </div>

            {loading ? (
              <div className="grid grid-cols-2 gap-4 animate-pulse" aria-hidden="true">
                {[0, 1].map((i) => (
                  <div key={i} className="border border-[#D4D1C7] bg-white p-3.5 space-y-3">
                    <div className="w-full aspect-[2/3] bg-[#E6E4DC]" />
                    <div className="h-4 w-3/4 bg-[#E6E4DC]" />
                    <div className="h-3 w-1/2 bg-[#ECEAE3]" />
                  </div>
                ))}
              </div>
            ) : books.length === 0 ? (
              <div className="border-[1.5px] border-[#111111] bg-[#F0EFEA] p-8 my-auto space-y-4">
                <p className="font-mono text-xs uppercase tracking-widest text-[#D9381E]">
                  KHO SÁCH ĐANG CẬP NHẬT
                </p>
                <h2 className="text-xl font-black uppercase tracking-tight text-[#111111]">
                  Chưa có ấn phẩm công khai
                </h2>
                <p className="text-xs text-[#444440] leading-relaxed">
                  Các đầu sách mới sẽ xuất hiện ngay tại đây khi được mở bán trong hệ thống.
                </p>
                <a
                  href="#/books"
                  className="inline-block px-4 py-2.5 bg-[#111111] text-[#F8F8F5] font-mono text-xs font-bold uppercase tracking-wider hover:bg-[#D9381E] transition-colors"
                >
                  Xem mục lục &rarr;
                </a>
              </div>
            ) : (
              <div
                className={`grid gap-4 my-auto ${
                  books.length === 1 ? 'grid-cols-1 max-w-xs mx-auto w-full' : 'grid-cols-2'
                }`}
              >
                {books.map((book, idx) => {
                  const isOutOfStock = book.availableStock <= 0
                  return (
                    <a
                      key={book.id}
                      href={`#/books/${book.id}`}
                      aria-label={`Xem chi tiết ${book.title}`}
                      className="group border border-[#111111] bg-white hover:border-[#D9381E] transition-colors flex flex-col justify-between"
                    >
                      <div className="px-3 py-2 border-b border-[#D4D1C7] flex items-center justify-between font-mono text-[10px] uppercase">
                        <span className="text-[#555550]">{String(idx + 1).padStart(2, '0')}</span>
                        <span className={isOutOfStock ? 'text-[#D9381E] font-bold' : 'text-[#111111]'}>
                          {isOutOfStock ? 'HẾT HÀNG' : `CÒN ${book.availableStock}`}
                        </span>
                      </div>

                      <div className="p-3 bg-[#F0EFEA]">
                        <div className="w-full aspect-[2/3] overflow-hidden bg-[#111111] text-[#F8F8F5] flex flex-col justify-between">
                          {book.coverImageUrl ? (
                            <img
                              src={book.coverImageUrl}
                              alt={book.title}
                              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                            />
                          ) : (
                            <div className="w-full h-full p-3.5 flex flex-col justify-between bg-[#1F1F1D] text-[#F8F8F5]">
                              <span className="font-mono text-[9px] uppercase tracking-widest text-white/60 truncate">
                                {book.categoryName}
                              </span>
                              <span className="text-xs font-bold leading-snug line-clamp-3">
                                {book.title}
                              </span>
                              <span className="font-mono text-[9px] text-[#D9381E]">BOOKLY</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="p-3 space-y-2">
                        <h2 className="text-xs sm:text-sm font-bold text-[#111111] leading-snug line-clamp-1 group-hover:text-[#D9381E] transition-colors">
                          {book.title}
                        </h2>
                        <div className="pt-2 border-t border-[#D4D1C7] flex items-center justify-between font-mono text-xs">
                          <span className="font-bold text-[#111111] tabular-nums">
                            {formatPriceVnd(book.price)}
                          </span>
                          <span className="text-[#D9381E] font-bold">&rarr;</span>
                        </div>
                      </div>
                    </a>
                  )
                })}
              </div>
            )}

            <div className="pt-3 border-t border-[#D4D1C7] flex items-center justify-between font-mono text-[11px] text-[#555550]">
              <span>DỮ LIỆU THẬT TỪ CƠ SỞ DỮ LIỆU</span>
              <span>2:3</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
