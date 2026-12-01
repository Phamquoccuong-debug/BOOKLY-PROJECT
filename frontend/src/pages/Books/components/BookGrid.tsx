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
      {/* TOP CONTROLS: RESULT COUNT & SORT BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E8DFC9]">
        <div className="text-xs sm:text-sm text-[#25272B]/75 font-medium">
          {loading ? (
            <span>Đang tải danh sách sách...</span>
          ) : (
            <>
              Hiển thị <span className="font-bold text-[#25272B]">{books.length}</span> /{' '}
              <span className="font-bold text-[#25272B]">{totalCount}</span> cuốn sách
              {isFiltered && (
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="ml-3 text-xs font-bold text-[#F4775B] hover:underline cursor-pointer"
                >
                  (Xóa bộ lọc)
                </button>
              )}
            </>
          )}
        </div>

        {/* Sort Select */}
        <div className="flex items-center gap-2">
          <label htmlFor="sort-select" className="text-xs font-bold text-[#25272B]/70 shrink-0">
            Sắp xếp:
          </label>
          <select
            id="sort-select"
            value={sortOption}
            onChange={(e) => onSortChange(e.target.value as BookSortOption)}
            disabled={loading}
            className="px-3 py-1.5 text-xs sm:text-sm bg-white text-[#25272B] rounded-xl border border-[#E8DFC9] focus:outline-hidden focus:border-[#3457E5] focus:ring-1 focus:ring-[#3457E5] disabled:opacity-60"
          >
            <option value="newest">Mới nhất (Newest)</option>
            <option value="title_asc">Tên sách: A–Z</option>
            <option value="price_asc">Giá: Thấp đến Cao</option>
            <option value="price_desc">Giá: Cao đến Thấp</option>
          </select>
        </div>
      </div>

      {/* LOADING STATE */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] p-4 sm:p-5 space-y-4 animate-pulse"
              aria-hidden="true"
            >
              <div className="w-full aspect-[2/3] rounded-xl bg-[#E8DFC9]/50" />
              <div className="space-y-2">
                <div className="h-3 w-1/3 rounded bg-[#E8DFC9]/50" />
                <div className="h-4 w-3/4 rounded bg-[#E8DFC9]/60" />
                <div className="h-3 w-1/2 rounded bg-[#E8DFC9]/40" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        /* ERROR STATE */
        <div
          role="alert"
          className="bg-[#FFFDF9] rounded-3xl border border-[#F4775B]/40 p-10 text-center space-y-4"
        >
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F4775B]/10 border border-[#F4775B]/25 text-[#C0421F] flex items-center justify-center">
            <svg
              className="w-7 h-7"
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
          <h3 className="text-lg sm:text-xl font-black text-[#25272B]">
            Không thể tải danh sách sách
          </h3>
          <p className="text-xs sm:text-sm text-[#25272B]/70 max-w-md mx-auto">
            {error}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="px-6 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      ) : books.length === 0 ? (
        /* EMPTY STATE */
        <div className="bg-[#FFFDF9] rounded-3xl border border-[#E8DFC9] p-10 sm:p-14 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#FFF0E6] text-[#F4775B] flex items-center justify-center">
            <svg
              className="w-8 h-8"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
              <line x1="8" y1="11" x2="14" y2="11" />
            </svg>
          </div>

          <h3 className="text-xl sm:text-2xl font-black text-[#25272B]">
            Không tìm thấy cuốn sách nào
          </h3>

          <p className="text-xs sm:text-sm text-[#25272B]/70 max-w-md mx-auto leading-relaxed">
            Không có cuốn sách nào khớp với từ khóa hoặc bộ lọc hiện tại. Hãy thử từ khóa khác hoặc xóa bộ lọc.
          </p>

          {isFiltered && (
            <div className="pt-2">
              <button
                type="button"
                onClick={onClearFilters}
                className="px-6 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer"
              >
                Xóa tất cả bộ lọc
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
            {books.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>

          {/* PAGINATION CONTROLS */}
          {totalPages > 1 && (
            <nav
              aria-label="Phân trang sách"
              className="pt-6 flex items-center justify-center gap-2 flex-wrap"
            >
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
                className="px-3.5 py-2 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold text-[#25272B] hover:border-[#3457E5] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                Trước
              </button>

              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => onPageChange(pageNum)}
                  aria-current={pageNum === page ? 'page' : undefined}
                  className={`w-9 h-9 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    pageNum === page
                      ? 'bg-[#3457E5] text-white shadow-xs'
                      : 'border border-[#E8DFC9] bg-white text-[#25272B] hover:border-[#3457E5]'
                  }`}
                >
                  {pageNum}
                </button>
              ))}

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
                className="px-3.5 py-2 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold text-[#25272B] hover:border-[#3457E5] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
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
