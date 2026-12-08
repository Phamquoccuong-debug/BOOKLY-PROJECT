import type { BookListItem, BookSortOption } from '../../../types/book'
import { BookCard } from './BookCard'

interface BookGridProps {
  books: BookListItem[]
  totalCount: number
  page: number
  totalPages: number
  sortOption: BookSortOption
  loading: boolean
  error: string | null
  isFiltered: boolean
  onSortChange: (option: BookSortOption) => void
  onPageChange: (nextPage: number) => void
  onClearFilters: () => void
  onRetry: () => void
}

export function BookGrid({
  books,
  totalCount,
  page,
  totalPages,
  sortOption,
  loading,
  error,
  isFiltered,
  onSortChange,
  onPageChange,
  onClearFilters,
  onRetry,
}: BookGridProps) {
  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3.5 border-b border-[#111111]">
        <div className="font-mono text-xs text-[#555550] uppercase tracking-wider">
          {loading ? (
            <span>Đang tải danh sách...</span>
          ) : (
            <>
              HIỂN THỊ <span className="font-bold text-[#111111] tabular-nums">{books.length}</span> /{' '}
              <span className="font-bold text-[#111111] tabular-nums">{totalCount}</span> ĐẦU SÁCH
              {isFiltered && (
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="ml-3 font-bold text-[#D9381E] hover:underline cursor-pointer"
                >
                  [Xóa lọc]
                </button>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="sort-select" className="font-mono text-xs font-bold uppercase text-[#555550] shrink-0">
            Sắp xếp:
          </label>
          <select
            id="sort-select"
            name="sort"
            value={sortOption}
            onChange={(e) => onSortChange(e.target.value as BookSortOption)}
            disabled={loading}
            className="px-3 py-1.5 text-xs bg-white text-[#111111] border border-[#111111] rounded-none focus:outline-hidden focus:border-[#D9381E] disabled:opacity-55"
          >
            <option value="newest">Mới nhất</option>
            <option value="title_asc">Tên sách: A–Z</option>
            <option value="price_asc">Giá: Thấp đến Cao</option>
            <option value="price_desc">Giá: Cao đến Thấp</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 xl:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="border border-[#D4D1C7] bg-white p-4 space-y-4 animate-pulse"
              aria-hidden="true"
            >
              <div className="w-full aspect-[2/3] bg-[#E6E4DC]" />
              <div className="space-y-2">
                <div className="h-3 w-1/3 bg-[#ECEAE3]" />
                <div className="h-4 w-3/4 bg-[#E6E4DC]" />
                <div className="h-3 w-1/2 bg-[#ECEAE3]" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="border-[1.5px] border-[#D9381E] bg-white p-8 text-center space-y-4"
        >
          <h3 className="text-base font-black uppercase text-[#111111]">
            Không thể tải danh sách sách
          </h3>
          <p className="text-xs sm:text-sm text-[#555550] max-w-md mx-auto">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="px-6 py-2.5 bg-[#111111] hover:bg-[#D9381E] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      ) : books.length === 0 ? (
        <div className="border border-[#111111] bg-white p-10 text-center space-y-4">
          <h3 className="text-lg font-black uppercase text-[#111111]">
            Không tìm thấy đầu sách phù hợp
          </h3>
          <p className="text-xs sm:text-sm text-[#555550] max-w-md mx-auto">
            Không có cuốn sách nào khớp với từ khóa hoặc bộ lọc hiện tại.
          </p>
          {isFiltered && (
            <button
              type="button"
              onClick={onClearFilters}
              className="px-6 py-2.5 bg-[#111111] hover:bg-[#D9381E] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              Xóa tất cả bộ lọc
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-5">
            {books.map((book, idx) => (
              <BookCard key={book.id} book={book} indexNumber={(page - 1) * 12 + idx + 1} />
            ))}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Phân trang sách"
              className="pt-6 border-t border-[#D4D1C7] flex items-center justify-center gap-1.5 flex-wrap"
            >
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
                className="px-3.5 py-2 border border-[#111111] bg-white font-mono text-xs font-bold uppercase text-[#111111] hover:bg-[#111111] hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                Trước
              </button>

              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => onPageChange(pageNum)}
                  aria-current={pageNum === page ? 'page' : undefined}
                  className={`w-9 h-9 font-mono text-xs font-bold border transition-colors cursor-pointer ${
                    pageNum === page
                      ? 'bg-[#111111] border-[#111111] text-white'
                      : 'border-[#D4D1C7] bg-white text-[#111111] hover:border-[#111111]'
                  }`}
                >
                  {String(pageNum).padStart(2, '0')}
                </button>
              ))}

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
                className="px-3.5 py-2 border border-[#111111] bg-white font-mono text-xs font-bold uppercase text-[#111111] hover:bg-[#111111] hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                Sau
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  )
}
