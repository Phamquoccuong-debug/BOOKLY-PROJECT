import { useState, useEffect, useCallback } from 'react'
import { getActiveCategories } from '../../../services/categoryService'
import type { CategoryResponse } from '../../../types/category'

function CategoryIcon({ slug, name }: { slug: string; name: string }) {
  const key = `${slug} ${name}`.toLowerCase()

  if (key.includes('kinh-te') || key.includes('kinh tế') || key.includes('tai-chinh')) {
    return (
      <svg
        className="w-5 h-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 3v18h18" />
        <path d="m19 9-5 5-4-4-3 3" />
      </svg>
    )
  }

  if (
    key.includes('cong-nghe') ||
    key.includes('lap-trinh') ||
    key.includes('công nghệ') ||
    key.includes('lập trình') ||
    key.includes('it')
  ) {
    return (
      <svg
        className="w-5 h-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polyline points="16 18 22 12 16 6" />
        <polyline points="8 6 2 12 8 18" />
      </svg>
    )
  }

  if (key.includes('ky-nang') || key.includes('kỹ năng') || key.includes('tam-ly')) {
    return (
      <svg
        className="w-5 h-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
      </svg>
    )
  }

  if (key.includes('thieu-nhi') || key.includes('thiếu nhi') || key.includes('truyen')) {
    return (
      <svg
        className="w-5 h-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    )
  }

  if (key.includes('ngoai-ngu') || key.includes('ngoại ngữ') || key.includes('giao-khoa')) {
    return (
      <svg
        className="w-5 h-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
      </svg>
    )
  }

  return (
    <svg
      className="w-5 h-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  )
}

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

    void init()
    return () => {
      isMounted = false
    }
  }, [])

  return (
    <section
      id="categories"
      aria-labelledby="category-heading"
      className="bg-white py-8 sm:py-10"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-[#EAE2D6]">
          <div>
            <h2
              id="category-heading"
              className="font-serif text-2xl sm:text-[26px] font-bold text-[#1F2937] tracking-tight"
            >
              Bạn muốn đọc gì hôm nay?
            </h2>
          </div>
          <p className="text-sm text-[#4B5563]">
            Chọn một chủ đề, mở một thế giới
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-none border border-[#F0EAE2] bg-white p-4 flex flex-col items-center gap-3 animate-pulse"
                aria-hidden="true"
              >
                <div className="w-12 h-12 rounded-none bg-[#F3F4F6]" />
                <div className="h-3.5 w-20 rounded-none bg-[#F3F4F6]" />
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
                Không thể tải danh mục sách
              </h3>
              <p className="text-xs text-[#6B7280]">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadCategories()}
              className="px-4 py-2 rounded-none bg-[#B63A2E] hover:bg-[#9E2E24] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              Thử lại
            </button>
          </div>
        ) : categories.length === 0 ? (
          <div className="rounded-none border border-[#EAECEF] bg-[#F9FAFB] p-8 text-center space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1F2937]">
              Chưa có thể loại sách nào đang hoạt động
            </h3>
            <p className="text-xs text-[#6B7280]">
              Danh mục sẽ xuất hiện ngay khi được kích hoạt trong hệ thống quản trị.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
            {categories.map((cat) => (
              <a
                key={cat.id}
                href={`#/books?category=${encodeURIComponent(cat.slug)}`}
                className="group rounded-none border border-[#E5DDD2] bg-white hover:border-[#B63A2E] p-4 flex flex-col items-center text-center gap-3 transition-colors"
              >
                <span className="w-12 h-12 rounded-none bg-[#FAF5EE] border border-[#EDE3D5] text-[#B63A2E] group-hover:bg-[#B63A2E] group-hover:border-[#B63A2E] group-hover:text-white inline-flex items-center justify-center transition-colors">
                  <CategoryIcon slug={cat.slug} name={cat.name} />
                </span>
                <span className="text-sm font-semibold text-[#1F2937] group-hover:text-[#B63A2E] leading-snug line-clamp-2 transition-colors">
                  {cat.name}
                </span>
              </a>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
