import { useEffect, useState } from 'react'
import { formatPriceVnd, getPublicBooks } from '../../../services/bookService'
import type { BookListItem } from '../../../types/book'

interface HeroSlideCopy {
  eyebrow: string
  title: string
  subtitle: string
  ctaLabel: string
  ctaHref: string
}

const HERO_SLIDES: HeroSlideCopy[] = [
  {
    eyebrow: 'BIÊN TẬP VIÊN LỰA CHỌN',
    title: 'Khám Phá Cuốn Sách Yêu Thích Tiếp Theo Của Bạn',
    subtitle:
      'Tuyển chọn những đầu sách hay thuộc nhiều lĩnh vực, tra cứu thông tin rõ ràng và đặt mua nhanh chóng với tồn kho cập nhật trực tiếp.',
    ctaLabel: 'Khám phá ngay',
    ctaHref: '#/books',
  },
  {
    eyebrow: 'SÁCH MỚI PHÁT HÀNH',
    title: 'Những Tựa Sách Mới Cập Bến Kho BOOKLY',
    subtitle:
      'Cập nhật liên tục các ấn phẩm mới nhất, hỗ trợ giao hàng toàn quốc cùng thanh toán linh hoạt qua COD hoặc VNPAY.',
    ctaLabel: 'Xem sách mới',
    ctaHref: '#/books',
  },
]

export function HeroSection() {
  const [books, setBooks] = useState<BookListItem[]>([])
  const [totalCount, setTotalCount] = useState<number>(0)
  const [loading, setLoading] = useState<boolean>(true)
  const [activeSlide, setActiveSlide] = useState<number>(0)

  useEffect(() => {
    let isMounted = true

    async function loadHeroBooks() {
      setLoading(true)
      const res = await getPublicBooks({ sort: 'newest', page: 1, pageSize: 4 })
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

  const slideCount = books.length >= 4 ? 2 : 1
  const safeSlideIndex = activeSlide % slideCount
  const currentSlide = HERO_SLIDES[safeSlideIndex]
  const visiblePair =
    safeSlideIndex === 1 && books.length >= 4 ? books.slice(2, 4) : books.slice(0, 2)

  return (
    <section aria-labelledby="hero-heading" className="bg-white pt-6 pb-8 sm:pt-8 sm:pb-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-none bg-[#F7EFE6] border border-[#E2D6C5] overflow-hidden px-6 py-9 sm:px-10 sm:py-12 lg:px-14 lg:py-14">
          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-10 items-center">
            {/* LEFT: Editorial Copy + Primary CTA */}
            <div className="lg:col-span-6 space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#B63A2E]">
                  {currentSlide.eyebrow}
                </span>
                {!loading && totalCount > 0 && (
                  <span className="text-xs font-medium px-2.5 py-0.5 rounded-none bg-white border border-[#DFD3C2] text-[#374151] tabular-nums">
                    {totalCount} đầu sách đang mở bán
                  </span>
                )}
              </div>

              <h1
                id="hero-heading"
                className="font-serif text-3xl sm:text-4xl lg:text-[44px] font-bold text-[#1F2937] tracking-[-0.015em] leading-[1.18]"
              >
                {currentSlide.title}
              </h1>

              <p className="text-sm sm:text-base text-[#374151] leading-relaxed max-w-xl">
                {currentSlide.subtitle}
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3.5">
                <a
                  href={currentSlide.ctaHref}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-none bg-[#B63A2E] hover:bg-[#9E2E24] active:bg-[#82231C] text-white text-sm font-semibold transition-colors"
                >
                  <span>{currentSlide.ctaLabel}</span>
                  <span aria-hidden="true">&rarr;</span>
                </a>
                <a
                  href="#categories"
                  className="inline-flex items-center gap-1.5 px-5 py-3 rounded-none bg-white hover:border-[#B63A2E] border border-[#D8CBB9] text-sm font-semibold text-[#1F2937] hover:text-[#B63A2E] transition-colors"
                >
                  Xem theo thể loại
                </a>
              </div>
            </div>

            {/* RIGHT: Editorial Staggered Twin Real Book Showcase (Straight 0px Frames) */}
            <div className="lg:col-span-6 flex items-center justify-center">
              {loading ? (
                <div
                  className="flex items-start justify-center gap-5 py-2 animate-pulse"
                  aria-hidden="true"
                >
                  <div className="w-36 sm:w-44 aspect-[2/3] rounded-none bg-[#E8DCCD]" />
                  <div className="w-36 sm:w-44 aspect-[2/3] rounded-none bg-[#E8DCCD] sm:mt-6" />
                </div>
              ) : visiblePair.length === 0 ? (
                <div className="w-full max-w-sm rounded-none bg-white border border-[#DFD3C2] p-6 text-center space-y-2">
                  <p className="font-serif text-base font-bold text-[#1F2937]">
                    Kho sách đang được cập nhật
                  </p>
                  <p className="text-xs text-[#4B5563]">
                    Các đầu sách mới nhất sẽ xuất hiện ngay tại đây khi được mở bán.
                  </p>
                </div>
              ) : (
                <div className="flex items-start justify-center gap-5 sm:gap-6 py-1">
                  {visiblePair.map((book, idx) => {
                    const staggerClass =
                      visiblePair.length === 2 && idx === 1 ? 'sm:mt-6' : ''

                    return (
                      <a
                        key={book.id}
                        href={`#/books/${book.id}`}
                        aria-label={`Xem chi tiết ${book.title} — ${formatPriceVnd(book.price)}`}
                        className={`group block w-36 sm:w-44 lg:w-48 bg-white p-2.5 border border-[#DDD1C0] hover:border-[#B63A2E] transition-colors ${staggerClass}`}
                      >
                        <div className="w-full aspect-[2/3] rounded-none overflow-hidden bg-[#2F3E46] border border-[#EFE7DC]">
                          {book.coverImageUrl ? (
                            <img
                              src={book.coverImageUrl}
                              alt={book.title}
                              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                            />
                          ) : (
                            <div className="w-full h-full p-4 flex flex-col justify-between bg-[#8C332B] text-[#FAF5EE]">
                              <span className="text-[10px] uppercase tracking-wider text-white/75 truncate">
                                {book.categoryName}
                              </span>
                              <span className="font-serif text-sm font-bold leading-snug line-clamp-3">
                                {book.title}
                              </span>
                              <span className="text-[10px] text-white/75">BOOKLY</span>
                            </div>
                          )}
                        </div>

                        <div className="pt-2.5 space-y-0.5">
                          <p className="text-xs font-semibold text-[#1F2937] group-hover:text-[#B63A2E] line-clamp-1 transition-colors">
                            {book.title}
                          </p>
                          <p className="text-xs font-bold text-[#B63A2E] tabular-nums">
                            {formatPriceVnd(book.price)}
                          </p>
                        </div>
                      </a>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Slide Dots */}
          {slideCount > 1 && (
            <div className="relative mt-6 flex items-center justify-center gap-2">
              {Array.from({ length: slideCount }).map((_, idx) => {
                const isActive = idx === safeSlideIndex
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    aria-label={`Chuyển đến banner ${idx + 1}`}
                    aria-current={isActive ? 'true' : undefined}
                    className={`h-1.5 rounded-none transition-all cursor-pointer ${
                      isActive ? 'w-8 bg-[#B63A2E]' : 'w-3 bg-[#D6C5B2] hover:bg-[#B63A2E]/60'
                    }`}
                  />
                )
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
