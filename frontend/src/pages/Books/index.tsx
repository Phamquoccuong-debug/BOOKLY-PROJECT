import { useState, useEffect, useCallback } from 'react'
import { getActiveCategories } from '../../services/categoryService'
import { getPublicBooks } from '../../services/bookService'
import type { CategoryResponse } from '../../types/category'
import type { BookListItem, BookSortOption } from '../../types/book'
import { BookFilters } from './components/BookFilters'
import { BookGrid } from './components/BookGrid'

interface BooksPageProps {
  initialCategorySlug?: string
}

const PAGE_SIZE = 12

export function BooksPage({ initialCategorySlug }: BooksPageProps) {
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const selectedCategorySlug = initialCategorySlug ?? null
  const [prevCategorySlug, setPrevCategorySlug] = useState(initialCategorySlug)
  const [sortOption, setSortOption] = useState<BookSortOption>('newest')
  const [page, setPage] = useState(1)

  if (prevCategorySlug !== initialCategorySlug) {
    setPrevCategorySlug(initialCategorySlug)
    setPage(1)
  }

  const [categories, setCategories] = useState<CategoryResponse[]>([])
  const [loadingCategories, setLoadingCategories] = useState(true)

  const [books, setBooks] = useState<BookListItem[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loadingBooks, setLoadingBooks] = useState(true)
  const [booksError, setBooksError] = useState<string | null>(null)

  // Debounce keyword search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Load active categories once
  useEffect(() => {
    let isMounted = true
    async function loadCategories() {
      setLoadingCategories(true)
      const res = await getActiveCategories()
      if (!isMounted) return
      if (res.ok) {
        setCategories(res.data)
      }
      setLoadingCategories(false)
    }
    void loadCategories()
    return () => {
      isMounted = false
    }
  }, [])

  const fetchBooks = useCallback(async () => {
    setLoadingBooks(true)
    setBooksError(null)
    const res = await getPublicBooks({
      search: debouncedSearch || undefined,
      categorySlug: selectedCategorySlug ?? undefined,
      sort: sortOption,
      page,
      pageSize: PAGE_SIZE,
    })

    if (res.ok) {
      setBooks(res.data.items)
      setTotalCount(res.data.totalCount)
      setTotalPages(res.data.totalPages)
    } else {
      setBooksError(res.message)
    }
    setLoadingBooks(false)
  }, [debouncedSearch, selectedCategorySlug, sortOption, page])

  useEffect(() => {
    let isMounted = true
    async function load() {
      setLoadingBooks(true)
      setBooksError(null)
      const res = await getPublicBooks({
        search: debouncedSearch || undefined,
        categorySlug: selectedCategorySlug ?? undefined,
        sort: sortOption,
        page,
        pageSize: PAGE_SIZE,
      })

      if (!isMounted) return
      if (res.ok) {
        setBooks(res.data.items)
        setTotalCount(res.data.totalCount)
        setTotalPages(res.data.totalPages)
      } else {
        setBooksError(res.message)
      }
      setLoadingBooks(false)
    }

    void load()
    return () => {
      isMounted = false
    }
  }, [debouncedSearch, selectedCategorySlug, sortOption, page])

  const handleSelectCategory = (slug: string | null) => {
    setPage(1)
    const nextHash = slug
      ? `#/books?category=${encodeURIComponent(slug)}`
      : '#/books'
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash
    }
  }

  const handleSortChange = (nextSort: BookSortOption) => {
    setSortOption(nextSort)
    setPage(1)
  }

  const handleClearFilters = () => {
    setSearchInput('')
    setDebouncedSearch('')
    setSortOption('newest')
    setPage(1)
    if (selectedCategorySlug !== null) {
      handleSelectCategory(null)
    }
  }

  const isFiltered =
    debouncedSearch !== '' ||
    selectedCategorySlug !== null ||
    sortOption !== 'newest'

  return (
    <main className="flex-1 w-full bg-[#FFF8EF] py-12 sm:py-16 md:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-12">
        {/* PAGE HEADER */}
        <div className="max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFF0E6] border border-[#F4775B]/25">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F4775B]" aria-hidden="true" />
            <p className="text-xs font-bold tracking-widest text-[#F4775B] uppercase">
              THE BOOK COLLECTION • BỘ SƯU TẬP SÁCH
            </p>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#25272B] tracking-tight leading-tight">
            Khám phá tủ sách BOOKLY.
          </h1>

          <p className="text-sm sm:text-base text-[#25272B]/80 leading-relaxed">
            Tìm kiếm theo tên sách, ISBN hoặc tác giả và lọc theo thể loại từ dữ liệu cửa hàng.
          </p>
        </div>

        {/* SEARCH BAR */}
        <div className="relative max-w-xl">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#25272B]/50">
            <svg
              className="w-5 h-5"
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
            </svg>
          </div>

          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo tên sách, ISBN hoặc tên tác giả..."
            className="w-full pl-11 pr-10 py-3 text-sm sm:text-base bg-white text-[#25272B] placeholder:text-[#25272B]/45 rounded-2xl border border-[#E8DFC9] focus:outline-hidden focus:border-[#3457E5] focus:ring-2 focus:ring-[#3457E5]/20 shadow-2xs transition-all"
            aria-label="Tìm kiếm sách theo tên, ISBN hoặc tác giả"
          />

          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#25272B]/50 hover:text-[#25272B] cursor-pointer"
              aria-label="Xóa từ khóa tìm kiếm"
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>

        {/* 2-COLUMN LAYOUT: SIDEBAR (FILTERS) + GRID (SORT & BOOKS) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* CATEGORY FILTER SIDEBAR */}
          <aside className="lg:col-span-3 w-full" aria-label="Lọc theo danh mục">
            <BookFilters
              categories={categories}
              selectedCategorySlug={selectedCategorySlug}
              onSelectCategory={handleSelectCategory}
              loading={loadingCategories}
            />
          </aside>

          {/* MAIN PRODUCT GRID & CONTROLS */}
          <section className="lg:col-span-9 w-full" aria-label="Danh sách sách">
            <BookGrid
              books={books}
              totalCount={totalCount}
              page={page}
              totalPages={totalPages}
              sortOption={sortOption}
              loading={loadingBooks}
              error={booksError}
              isFiltered={isFiltered}
              onSortChange={handleSortChange}
              onPageChange={setPage}
              onClearFilters={handleClearFilters}
              onRetry={fetchBooks}
            />
          </section>
        </div>
      </div>
    </main>
  )
}
