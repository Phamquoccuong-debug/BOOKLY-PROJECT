import { useState, useEffect, useCallback } from 'react'
import { getActiveCategories } from '../../services/categoryService'
import { getPublicBooks } from '../../services/bookService'
import type { CategoryResponse } from '../../types/category'
import type { BookListItem, BookSortOption } from '../../types/book'
import { BookFilters } from './components/BookFilters'
import { BookGrid } from './components/BookGrid'

interface BooksPageProps {
  initialCategorySlug?: string
  initialSearchQuery?: string
}

const PAGE_SIZE = 12

export function BooksPage({ initialCategorySlug, initialSearchQuery }: BooksPageProps) {
  const [searchInput, setSearchInput] = useState(initialSearchQuery ?? '')
  const [debouncedSearch, setDebouncedSearch] = useState((initialSearchQuery ?? '').trim())
  const selectedCategorySlug = initialCategorySlug ?? null
  const [prevCategorySlug, setPrevCategorySlug] = useState(initialCategorySlug)
  const [prevSearchQuery, setPrevSearchQuery] = useState(initialSearchQuery)
  const [sortOption, setSortOption] = useState<BookSortOption>('newest')
  const [page, setPage] = useState(1)

  if (prevCategorySlug !== initialCategorySlug) {
    setPrevCategorySlug(initialCategorySlug)
    setPage(1)
  }

  if (prevSearchQuery !== initialSearchQuery) {
    setPrevSearchQuery(initialSearchQuery)
    setSearchInput(initialSearchQuery ?? '')
    setDebouncedSearch((initialSearchQuery ?? '').trim())
    setPage(1)
  }

  const [categories, setCategories] = useState<CategoryResponse[]>([])
  const [loadingCategories, setLoadingCategories] = useState(true)

  const [books, setBooks] = useState<BookListItem[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loadingBooks, setLoadingBooks] = useState(true)
  const [booksError, setBooksError] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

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
    if (selectedCategorySlug !== null || initialSearchQuery) {
      window.location.hash = '#/books'
    }
  }

  const isFiltered =
    debouncedSearch !== '' ||
    selectedCategorySlug !== null ||
    sortOption !== 'newest'

  return (
    <main className="flex-1 w-full bg-[#F8F8F5] py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-10">
        {/* Swiss Page Header */}
        <div className="pb-6 border-b-[1.5px] border-[#111111] grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-7 space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#555550]">
              CATALOG / MỤC LỤC SÁCH
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black uppercase text-[#111111] tracking-tight leading-none">
              Tủ sách BOOKLY
            </h1>
            <p className="text-sm text-[#555550] leading-relaxed">
              Tìm kiếm theo tên sách, mã ISBN hoặc tác giả và lọc trực tiếp theo thể loại.
            </p>
          </div>

          {/* Search Input */}
          <div className="lg:col-span-5">
            <div className="relative flex items-stretch">
              <input
                id="catalog-search"
                name="catalogSearch"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Tìm theo tên sách, ISBN hoặc tác giả..."
                aria-label="Tìm kiếm sách theo tên, ISBN hoặc tác giả"
                className="w-full px-4 py-3 pr-10 text-sm bg-white text-[#111111] placeholder:text-[#6B6A65] border-[1.5px] border-[#111111] rounded-none focus:outline-hidden focus:border-[#D9381E]"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  className="absolute inset-y-0 right-0 px-3 font-mono text-xs font-bold text-[#555550] hover:text-[#D9381E] cursor-pointer"
                  aria-label="Xóa từ khóa tìm kiếm"
                >
                  [×]
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 2-Column Layout: Filter Rail + Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <aside className="lg:col-span-3 w-full" aria-label="Lọc theo danh mục">
            <BookFilters
              categories={categories}
              selectedCategorySlug={selectedCategorySlug}
              onSelectCategory={handleSelectCategory}
              loading={loadingCategories}
            />
          </aside>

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
