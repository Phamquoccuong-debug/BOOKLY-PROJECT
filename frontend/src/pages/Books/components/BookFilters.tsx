import type { CategoryResponse } from '../../../types/category'

interface BookFiltersProps {
  categories: CategoryResponse[]
  selectedCategorySlug: string | null
  onSelectCategory: (slug: string | null) => void
  loading?: boolean
}

export function BookFilters({
  categories,
  selectedCategorySlug,
  onSelectCategory,
  loading = false,
}: BookFiltersProps) {
  return (
    <div className="space-y-4">
      {/* DESKTOP & TABLET SIDEBAR / LIST */}
      <div className="hidden lg:block bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] p-5 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-widest text-[#25272B] pb-2 border-b border-[#E8DFC9]/70">
          Categories • Thể loại
        </h3>

        {loading ? (
          <div className="space-y-2 animate-pulse" aria-hidden="true">
            <div className="h-10 rounded-xl bg-[#E8DFC9]/50" />
            <div className="h-10 rounded-xl bg-[#E8DFC9]/40" />
            <div className="h-10 rounded-xl bg-[#E8DFC9]/40" />
          </div>
        ) : (
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => onSelectCategory(null)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all text-left cursor-pointer ${
                selectedCategorySlug === null
                  ? 'bg-[#3457E5] text-white shadow-xs'
                  : 'text-[#25272B]/80 hover:bg-[#FFF8EF] hover:text-[#3457E5]'
              }`}
            >
              <span>Tất cả sách</span>
            </button>

            {categories.map((cat) => {
              const isSelected = selectedCategorySlug === cat.slug
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.slug)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all text-left cursor-pointer ${
                    isSelected
                      ? 'bg-[#3457E5] text-white shadow-xs'
                      : 'text-[#25272B]/80 hover:bg-[#FFF8EF] hover:text-[#3457E5]'
                  }`}
                >
                  <span className="truncate">{cat.name}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* MOBILE HORIZONTALLY SCROLLABLE CHIPS */}
      <div className="lg:hidden w-full overflow-x-auto pb-2 scrollbar-none">
        <div className="flex items-center gap-2 whitespace-nowrap min-w-max">
          <button
            type="button"
            onClick={() => onSelectCategory(null)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              selectedCategorySlug === null
                ? 'bg-[#3457E5] text-white shadow-xs'
                : 'bg-[#FFFDF9] text-[#25272B]/80 border border-[#E8DFC9] hover:border-[#3457E5]'
            }`}
          >
            <span>Tất cả sách</span>
          </button>

          {categories.map((cat) => {
            const isSelected = selectedCategorySlug === cat.slug
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.slug)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#3457E5] text-white shadow-xs'
                    : 'bg-[#FFFDF9] text-[#25272B]/80 border border-[#E8DFC9] hover:border-[#3457E5]'
                }`}
              >
                <span>{cat.name}</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
