import { useState, useEffect, useCallback } from 'react'
import { getActiveCategories } from '../../../services/categoryService'
import type { CategoryResponse } from '../../../types/category'

const ACCENT_PALETTE = [
  {
    accentColor: '#F4775B',
    accentBg: 'bg-[#F4775B]/10',
    accentBorder: 'border-[#F4775B]/30',
  },
  {
    accentColor: '#2D6A4F',
    accentBg: 'bg-[#B9DDCC]/35',
    accentBorder: 'border-[#B9DDCC]',
  },
  {
    accentColor: '#9A6B00',
    accentBg: 'bg-[#F5D66B]/30',
    accentBorder: 'border-[#F5D66B]',
  },
  {
    accentColor: '#3457E5',
    accentBg: 'bg-[#3457E5]/10',
    accentBorder: 'border-[#3457E5]/30',
  },
] as const

export function CategorySection() {
  const [categories, setCategories] = useState<CategoryResponse[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const loadCategories = useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await getActiveCategories()
    if (res.ok) {
      setCategories(res.data)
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
      const res = await getActiveCategories()
      if (!isMounted) return
      if (res.ok) {
        setCategories(res.data)
      } else {
        setError(res.message)
      }
      setLoading(false)
    }

    init()
    return () => {
      isMounted = false
    }
  }, [])

  return (
    <section
      id="categories"
      aria-labelledby="category-heading"
      className="relative bg-[#FFF8EF] py-14 sm:py-18 md:py-22 border-t border-[#E8DFC9]/60"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* SECTION HEADER */}
        <div className="max-w-2xl mb-10 sm:mb-14 space-y-3">
          {/* Eyebrow */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFF0E6] border border-[#F4775B]/20">
            <span
              className="w-1.5 h-1.5 rounded-full bg-[#F4775B]"
              aria-hidden="true"
            />
            <p className="text-xs font-bold tracking-widest text-[#F4775B] uppercase">
              FIND YOUR NEXT READ • TÌM CUỐN SÁCH TIẾP THEO
            </p>
          </div>

          {/* Heading */}
          <h2
            id="category-heading"
            className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#25272B] tracking-tight leading-tight"
          >
            Khám phá theo thể loại.
          </h2>

          {/* Description */}
          <p className="text-sm sm:text-base text-[#25272B]/75 leading-relaxed">
            Từ những câu chuyện lôi cuốn đến những góc nhìn mới mẻ, hãy tìm một giá sách dành riêng cho bạn.
          </p>
        </div>

        {/* LOADING STATE */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] p-6 sm:p-7 space-y-4 animate-pulse"
                aria-hidden="true"
              >
                <div className="w-12 h-12 rounded-xl bg-[#E8DFC9]/50" />
                <div className="space-y-2">
                  <div className="h-5 w-3/4 rounded bg-[#E8DFC9]/60" />
                  <div className="h-3 w-1/2 rounded bg-[#E8DFC9]/40" />
                </div>
                <div className="pt-4 border-t border-[#E8DFC9]/60 h-4 w-2/3 rounded bg-[#E8DFC9]/40" />
              </div>
            ))}
          </div>
        ) : error ? (
          /* ERROR STATE */
          <div
            role="alert"
            className="bg-[#FFFDF9] rounded-2xl border border-[#F4775B]/40 p-8 text-center max-w-xl mx-auto space-y-4"
          >
            <div className="w-12 h-12 mx-auto rounded-xl bg-[#F4775B]/10 border border-[#F4775B]/30 flex items-center justify-center text-[#C0421F]">
              <svg
                className="w-6 h-6"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#25272B]">
                Không thể tải danh mục sách
              </h3>
              <p className="text-sm text-[#25272B]/70">{error}</p>
            </div>
            <button
              type="button"
              onClick={loadCategories}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        ) : categories.length === 0 ? (
          /* EMPTY STATE */
          <div className="bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] p-10 text-center max-w-xl mx-auto space-y-3">
            <div className="w-12 h-12 mx-auto rounded-xl bg-[#F5D66B]/30 border border-[#F5D66B] flex items-center justify-center text-[#9A6B00]">
              <svg
                className="w-6 h-6"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" />
                <path d="M6 2v20" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-[#25272B]">
              Hiện chưa có thể loại sách nào đang hoạt động
            </h3>
            <p className="text-sm text-[#25272B]/65">
              Các danh mục mới sẽ sớm được cập nhật trên kệ sách của BOOKLY.
            </p>
          </div>
        ) : (
          /* CATEGORY CARDS GRID */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {categories.map((cat, idx) => {
              const palette = ACCENT_PALETTE[idx % ACCENT_PALETTE.length]
              return (
                <a
                  key={cat.id}
                  href={`#/books?category=${encodeURIComponent(cat.slug)}`}
                  className="group relative bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] p-6 sm:p-7 flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:border-[#3457E5]/40 hover:shadow-xs focus:outline-hidden focus:ring-2 focus:ring-[#3457E5]/40"
                >
                  {/* Top Accent Strip */}
                  <div
                    className="absolute top-0 left-6 right-6 h-1 rounded-b-sm"
                    style={{ backgroundColor: palette.accentColor }}
                    aria-hidden="true"
                  />

                  <div className="space-y-4 pt-1">
                    {/* Category Decorative Icon Badge */}
                    <div
                      className={`w-12 h-12 rounded-xl ${palette.accentBg} ${palette.accentBorder} border flex items-center justify-center transition-transform group-hover:scale-105 duration-200`}
                    >
                      <svg
                        className="w-6 h-6"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke={palette.accentColor}
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" />
                        <path d="M6 2v20" />
                        <path d="M12 6h5" />
                        <path d="M12 10h5" />
                      </svg>
                    </div>

                    {/* Title & Slug */}
                    <div>
                      <h3 className="text-lg sm:text-xl font-black text-[#25272B] tracking-tight group-hover:text-[#3457E5] transition-colors">
                        {cat.name}
                      </h3>
                      <p className="text-xs font-mono text-[#25272B]/50 mt-1 truncate">
                        /{cat.slug}
                      </p>
                    </div>
                  </div>

                  {/* Subtle Shelf Label */}
                  <div className="pt-5 mt-5 border-t border-[#E8DFC9]/60 flex items-center justify-between text-xs font-semibold text-[#25272B]/60">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: palette.accentColor }}
                        aria-hidden="true"
                      />
                      Khám phá kệ sách
                    </span>
                    <span
                      className="text-xs font-bold group-hover:translate-x-1 transition-transform"
                      style={{ color: palette.accentColor }}
                      aria-hidden="true"
                    >
                      &rarr;
                    </span>
                  </div>
                </a>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
