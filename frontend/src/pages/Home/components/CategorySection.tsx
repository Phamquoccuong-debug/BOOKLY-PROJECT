import { useState, useEffect, useCallback } from 'react'
import { getActiveCategories } from '../../../services/categoryService'
import type { CategoryResponse } from '../../../types/category'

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
      className="bg-[#F8F8F5] py-12 sm:py-16 border-b-[1.5px] border-[#111111]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Swiss Section Bar */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#111111]">
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#555550]">
              01 / PHÂN LOẠI
            </p>
            <h2
              id="category-heading"
              className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-[#111111]"
            >
              Thể loại sách
            </h2>
          </div>
          {!loading && !error && (
            <span className="font-mono text-xs text-[#555550] tabular-nums">
              {String(categories.length).padStart(2, '0')} DANH MỤC HOẠT ĐỘNG
            </span>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-[#D4D1C7]">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="border-r border-b border-[#D4D1C7] bg-white p-6 space-y-4 animate-pulse"
                aria-hidden="true"
              >
                <div className="h-3 w-8 bg-[#E6E4DC]" />
                <div className="h-6 w-3/4 bg-[#E6E4DC]" />
                <div className="h-3 w-1/2 bg-[#ECEAE3]" />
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
                Không thể tải danh mục sách
              </h3>
              <p className="text-xs text-[#555550]">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadCategories()}
              className="px-5 py-2.5 bg-[#111111] hover:bg-[#D9381E] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
            >
              Thử lại
            </button>
          </div>
        ) : categories.length === 0 ? (
          <div className="border border-[#D4D1C7] bg-white p-8 text-center space-y-2">
            <h3 className="text-sm font-bold uppercase text-[#111111]">
              Chưa có thể loại sách nào đang hoạt động
            </h3>
            <p className="text-xs text-[#555550]">
              Danh mục sẽ xuất hiện ngay khi được kích hoạt trong hệ thống quản trị.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-[#111111]">
            {categories.map((cat, idx) => (
              <a
                key={cat.id}
                href={`#/books?category=${encodeURIComponent(cat.slug)}`}
                className="group border-r border-b border-[#111111] bg-white hover:bg-[#111111] hover:text-[#F8F8F5] p-6 flex flex-col justify-between gap-6 transition-colors focus:outline-hidden focus:ring-1 focus:ring-[#D9381E]"
              >
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="text-[#D9381E] font-bold">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-[#6B6A65] group-hover:text-white/60 transition-colors">
                    /{cat.slug}
                  </span>
                </div>

                <div className="flex items-end justify-between gap-3">
                  <h3 className="text-lg font-extrabold tracking-tight leading-snug">
                    {cat.name}
                  </h3>
                  <span
                    className="font-mono text-sm font-bold text-[#111111] group-hover:text-[#D9381E] transition-colors shrink-0"
                    aria-hidden="true"
                  >
                    &rarr;
                  </span>
                </div>
              </a>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
