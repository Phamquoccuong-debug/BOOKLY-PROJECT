import { useEffect, useMemo, useState } from 'react'
import { resolveMediaUrl } from '../../config/api'
import { getActiveCategories } from '../../services/categoryService'
import { getPublicBooks } from '../../services/bookService'
import type { BookListItem, BookSortOption } from '../../types/book'
import type { CategoryResponse } from '../../types/category'
import { BookCard } from './components/BookCard'
const prices = ['Dưới 100.000đ', '100.000đ – 150.000đ', 'Trên 150.000đ']
const size = 12
export function BooksPage({
  initialCategorySlug,
  initialSearchQuery,
  view,
}: {
  initialCategorySlug?: string
  initialSearchQuery?: string
  view?: string
}) {
  const [cats, setCats] = useState<CategoryResponse[]>([]),
    [books, setBooks] = useState<BookListItem[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [sort, setSort] = useState<BookSortOption>(
      view === 'best' ? 'best_selling' : 'newest',
    ),
    [price, setPrice] = useState<number[]>([]),
    [authors, setAuthors] = useState<string[]>([]),
    [authorSearch, setAuthorSearch] = useState(''),
    [expanded, setExpanded] = useState(false),
    [page, setPage] = useState(1),
    [retry, setRetry] = useState(0),
    [searchInput, setSearchInput] = useState(initialSearchQuery || '')
  useEffect(() => {
    void getActiveCategories().then((r) => {
      if (r.ok)
        setCats(
          r.data
            .slice()
            .sort(
              (a, b) =>
                Number(b.slug === initialCategorySlug) -
                Number(a.slug === initialCategorySlug),
            ),
        )
    })
  }, [initialCategorySlug])
  useEffect(() => {
    let alive = true
    async function run() {
      await Promise.resolve()
      if (!alive) return
      setLoading(true)
      setError('')
      let result: BookListItem[] = []
      let p = 1
      let total = 1
      while (p <= total) {
        const r = await getPublicBooks({
          categorySlug: initialCategorySlug,
          search: initialSearchQuery,
          sort,
          page: p,
          pageSize: 50,
        })
        if (!alive) return
        if (!r.ok) {
          setError(r.message)
          setLoading(false)
          return
        }
        result = result.concat(r.data.items)
        total = r.data.totalPages
        p++
      }
      if (alive) {
        setBooks(result)
        setLoading(false)
      }
    }
    void run()
    return () => {
      alive = false
    }
  }, [initialCategorySlug, initialSearchQuery, sort, retry])
  const authorList = useMemo(
    () =>
      [...new Set(books.flatMap((b) => b.authors))].filter((a) =>
        a
          .toLocaleLowerCase('vi')
          .includes(authorSearch.toLocaleLowerCase('vi')),
      ),
    [books, authorSearch],
  )
  const filtered = books.filter(
    (b) =>
      (!price.length ||
        price.some((p) =>
          p === 0
            ? b.price < 100000
            : p === 1
              ? b.price >= 100000 && b.price <= 150000
              : b.price > 150000,
        )) &&
      (!authors.length || b.authors.some((a) => authors.includes(a))),
  )
  const title = initialSearchQuery
    ? 'Kết quả tìm kiếm'
    : initialCategorySlug
      ? cats.find((c) => c.slug === initialCategorySlug)?.name ||
        'Danh mục sách'
      : view === 'new'
        ? 'Sách mới'
        : view === 'best'
          ? 'Sách bán chạy'
          : view === 'offers'
            ? 'Danh mục sách'
            : 'Tất cả sách'
  const toggle = <T,>(v: T, arr: T[], set: (v: T[]) => void) => {
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])
    setPage(1)
  }
  const clear = () => {
    setPrice([])
    setAuthors([])
    setSort('newest')
    setPage(1)
    setAuthorSearch('')
  }
  const covers =
    initialCategorySlug === 'van-hoc'
      ? [
          'e4fa1e9677a909b8.png',
          'e079dd19189d3682.png',
          'c66a5794841e4dbe.png',
        ].map((x) => '/figma/' + x)
      : books
          .filter((b) => b.coverImageUrl)
          .slice(0, 3)
          .map((b) => resolveMediaUrl(b.coverImageUrl!))
  return (
    <main className="bk-catalog">
      <div className="bk-wrap">
        <div className="bk-breadcrumb">
          <a href="#/">Trang chủ</a> / {title}
        </div>
        <div className="bk-catalog-layout">
          <aside className="bk-filter">
            <div className="bk-filter-heading">
              <strong>Bộ lọc</strong>
              <button onClick={clear}>Xóa tất cả</button>
            </div>
            <section>
              <h3>Thể loại</h3>
              {(expanded ? cats : cats.slice(0, 3)).map((c) => (
                <label key={c.id}>
                  <input
                    type="checkbox"
                    checked={initialCategorySlug === c.slug}
                    onChange={() =>
                      (location.hash =
                        initialCategorySlug === c.slug
                          ? '#/books'
                          : '#/books?category=' + encodeURIComponent(c.slug))
                    }
                  />
                  {c.name}
                </label>
              ))}
              {cats.length > 3 && (
                <button onClick={() => setExpanded(!expanded)}>
                  {expanded ? 'Thu gọn' : 'Xem thêm'}
                </button>
              )}
            </section>
            <section>
              <h3>Khoảng giá</h3>
              {prices.map((p, i) => (
                <label key={p}>
                  <input
                    type="checkbox"
                    checked={price.includes(i)}
                    onChange={() => toggle(i, price, setPrice)}
                  />
                  {p}
                </label>
              ))}
            </section>
            <section>
              <h3>Tác giả</h3>
              <input
                className="bk-author-search"
                value={authorSearch}
                onChange={(e) => setAuthorSearch(e.target.value)}
                placeholder="Tìm tác giả..."
              />
              {authorList.slice(0, expanded ? 99 : 5).map((a) => (
                <label key={a}>
                  <input
                    type="checkbox"
                    checked={authors.includes(a)}
                    onChange={() => toggle(a, authors, setAuthors)}
                  />
                  {a}
                </label>
              ))}
              {authorList.length > 5 && (
                <button onClick={() => setExpanded(!expanded)}>Xem thêm</button>
              )}
            </section>
            <section>
              <h3>Ấn bản</h3>
              {['Bìa cứng', 'Bìa mềm', 'Giới hạn'].map((x) => (
                <label key={x} title="Chưa có dữ liệu ấn bản">
                  <input type="checkbox" disabled />
                  {x}
                </label>
              ))}
            </section>
            <section>
              <h3>Đánh giá</h3>
              {[5, 4, 3].map((n) => (
                <label key={n} title="Chưa có dữ liệu đánh giá">
                  <input type="checkbox" disabled />
                  <span className="bk-stars">{'★'.repeat(n)}</span>
                  {n < 5 ? 'trở lên' : ''}
                </label>
              ))}
            </section>
          </aside>
          <section className="bk-catalog-results">
            <form
              className="bk-catalog-search"
              onSubmit={(e) => {
                e.preventDefault()
                const p = new URLSearchParams()
                if (initialCategorySlug) p.set('category', initialCategorySlug)
                if (searchInput.trim()) p.set('search', searchInput.trim())
                location.hash = '#/books' + (p.size ? '?' + p.toString() : '')
              }}
            >
              <input
                aria-label="Tìm sách trong danh mục"
                placeholder="Tìm sách, tác giả hoặc ISBN..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              <button className="bk-primary" type="submit">
                Tìm kiếm
              </button>
            </form>

            {!initialSearchQuery && view !== 'best' && (
              <div className="bk-catalog-banner">
                <h1>{title}</h1>
                <div>
                  {covers.map((c, i) => (
                    <img key={i} src={c} alt="" />
                  ))}
                </div>
              </div>
            )}
            <div className="bk-catalog-toolbar">
              <h2>
                {initialSearchQuery
                  ? 'Kết quả cho “' + initialSearchQuery + '”'
                  : title.toLocaleUpperCase('vi')}
              </h2>
              <label>
                Sắp xếp theo:{' '}
                <select
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value as BookSortOption)
                    setPage(1)
                  }}
                >
                  <option value="newest">Mặc định</option>
                  <option value="title_asc">Tên A–Z</option>
                  <option value="price_asc">Giá tăng dần</option>
                  <option value="best_selling">Bán chạy</option>
                  <option value="price_desc">Giá giảm dần</option>
                </select>
              </label>
            </div>
            {loading ? (
              <p>Đang tải sách…</p>
            ) : error ? (
              <div role="alert">
                {error}{' '}
                <button onClick={() => setRetry(retry + 1)}>Thử lại</button>
              </div>
            ) : filtered.length ? (
              <>
                <div className="bk-catalog-grid">
                  {filtered.slice((page - 1) * size, page * size).map((b) => (
                    <BookCard book={b} key={b.id} />
                  ))}
                </div>
                <div className="bk-pagination">
                  {Array.from(
                    { length: Math.ceil(filtered.length / size) },
                    (_, i) => (
                      <button
                        key={i}
                        className={page === i + 1 ? 'active' : ''}
                        onClick={() => {
                          setPage(i + 1)
                          window.scrollTo(0, 0)
                        }}
                      >
                        {i + 1}
                      </button>
                    ),
                  )}
                </div>
              </>
            ) : (
              <div className="bk-panel">
                <h2>Không tìm thấy sách</h2>
                <p>Hãy thử từ khóa khác hoặc thay đổi bộ lọc.</p>
                <a className="bk-primary" href="#/books">
                  Khám phá sách
                </a>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  )
}
