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
      {/* Desktop Ruled Sidebar */}
      <div className="hidden lg:block bg-white border border-[#111111]">
        <div className="px-4 py-3 border-b border-[#111111] bg-[#F0EFEA] font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#111111]">
          Thể loại
        </div>

        {loading ? (
          <div className="p-4 space-y-2 animate-pulse" aria-hidden="true">
            <div className="h-9 bg-[#E6E4DC]" />
            <div className="h-9 bg-[#ECEAE3]" />
            <div className="h-9 bg-[#ECEAE3]" />
          </div>
        ) : (
          <div className="divide-y divide-[#D4D1C7]">
            <button
              type="button"
              onClick={() => onSelectCategory(null)}
              className={`w-full flex items-center justify-between px-4 py-3 text-xs font-bold uppercase tracking-wider text-left transition-colors cursor-pointer ${
                selectedCategorySlug === null
                  ? 'bg-[#111111] text-[#F8F8F5]'
                  : 'text-[#111111] hover:bg-[#F0EFEA]'
              }`}
            >
              <span>Tất cả sách</span>
              <span className="font-mono text-[10px]">00</span>
            </button>

            {categories.map((cat, idx) => {
              const isSelected = selectedCategorySlug === cat.slug
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.slug)}
                  className={`w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#111111] text-[#F8F8F5]'
                      : 'text-[#111111] hover:bg-[#F0EFEA]'
                  }`}
                >
                  <span className="truncate">{cat.name}</span>
                  <span className={`font-mono text-[10px] ${isSelected ? 'text-[#D9381E]' : 'text-[#6B6A65]'}`}>
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Mobile Scrollable Strip */}
      <div className="lg:hidden w-full overflow-x-auto pb-1">
        <div className="flex items-center gap-2 whitespace-nowrap min-w-max">
          <button
            type="button"
            onClick={() => onSelectCategory(null)}
            className={`px-3.5 py-2 text-xs font-mono font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
              selectedCategorySlug === null
                ? 'bg-[#111111] border-[#111111] text-[#F8F8F5]'
                : 'bg-white border-[#111111] text-[#111111]'
            }`}
          >
            Tất cả
          </button>

          {categories.map((cat) => {
            const isSelected = selectedCategorySlug === cat.slug
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.slug)}
                className={`px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#111111] border-[#111111] text-[#F8F8F5]'
                    : 'bg-white border-[#D4D1C7] text-[#111111] hover:border-[#111111]'
                }`}
              >
                {cat.name}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
