import { useEffect, useState } from 'react'
import { useFavorites } from '../../context/useFavorites'
import { getPublicBookById } from '../../services/bookService'
import type { BookListItem } from '../../types/book'
import { BookCard } from '../Books/components/BookCard'
export function FavoritesContent() {
  const { ids, loading, error } = useFavorites(),
    [books, setBooks] = useState<BookListItem[]>([]),
    [loadingBooks, setLoadingBooks] = useState(false)
  useEffect(() => {
    let live = true
    void (async () => {
      await Promise.resolve()
      if (!live) return
      setLoadingBooks(true)
      try {
        const results = await Promise.all(ids.map((id) => getPublicBookById(id)))
        if (live)
          setBooks(
            results.flatMap((r) =>
              r.ok
                ? [{ ...r.data, authors: r.data.authors.map((a) => a.name) }]
                : [],
            ),
          )
      } finally {
        if (live) setLoadingBooks(false)
      }
    })()
    return () => {
      live = false
    }
  }, [ids])
  return (
    <>
      <h1>Sách yêu thích</h1>
      <p>Danh sách những cuốn sách bạn đã lưu.</p>
      {error && (
        <p role="alert" className="bk-notice">
          {error}
        </p>
      )}
      {loading || loadingBooks ? (
        <p>Đang tải…</p>
      ) : books.length ? (
        <div className="bk-favorite-grid">
          {books
            .filter((b) => ids.includes(b.id))
            .map((b) => (
              <BookCard key={b.id} book={b} />
            ))}
        </div>
      ) : (
        <div className="bk-panel">
          <h3>Chưa có sách yêu thích khả dụng</h3>
          <a className="bk-primary" href="#/books">
            Khám phá sách
          </a>
        </div>
      )}
    </>
  )
}
