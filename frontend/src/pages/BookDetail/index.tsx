import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../../context/useAuth'
import { useCart } from '../../context/useCart'
import { formatPriceVnd, getPublicBookById } from '../../services/bookService'
import { MAX_CART_ITEM_QUANTITY } from '../../types/cart'
import type { BookDetail } from '../../types/book'

interface BookDetailProps {
  bookId: string
}

export function BookDetailPage({ bookId }: BookDetailProps) {
  const { user, status: authStatus } = useAuth()
  const { addToCart, pendingBookIds } = useCart()

  const numericId = Number(bookId)
  const isValidNumericId = Number.isInteger(numericId) && numericId > 0

  const [book, setBook] = useState<BookDetail | null>(null)
  const [loading, setLoading] = useState<boolean>(isValidNumericId)
  const [notFound, setNotFound] = useState<boolean>(!isValidNumericId)
  const [error, setError] = useState<string | null>(null)
  const [addQuantity, setAddQuantity] = useState<number>(1)
  const [cartFeedback, setCartFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const loadBook = useCallback(async () => {
    if (!isValidNumericId) {
      setNotFound(true)
      setLoading(false)
      setBook(null)
      return
    }

    setLoading(true)
    setNotFound(false)
    setError(null)

    const res = await getPublicBookById(numericId)
    if (res.ok) {
      setBook(res.data)
    } else if (res.code === 'not_found') {
      setNotFound(true)
      setBook(null)
    } else {
      setError(res.message)
      setBook(null)
    }
    setLoading(false)
  }, [isValidNumericId, numericId])

  useEffect(() => {
    let isMounted = true

    async function init() {
      if (!isValidNumericId) {
        if (!isMounted) return
        setNotFound(true)
        setLoading(false)
        setBook(null)
        return
      }

      setLoading(true)
      setNotFound(false)
      setError(null)

      const res = await getPublicBookById(numericId)
      if (!isMounted) return

      if (res.ok) {
        setBook(res.data)
      } else if (res.code === 'not_found') {
        setNotFound(true)
        setBook(null)
      } else {
        setError(res.message)
        setBook(null)
      }
      setLoading(false)
    }

    void init()
    return () => {
      isMounted = false
    }
  }, [isValidNumericId, numericId])

  // LOADING STATE
  if (loading) {
    return (
      <main className="flex-1 w-full bg-[#FFF8EF] py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 animate-pulse">
            <div className="lg:col-span-5 flex justify-center">
              <div className="w-full max-w-md aspect-[2/3] rounded-3xl bg-[#E8DFC9]/50" />
            </div>
            <div className="lg:col-span-7 space-y-6 py-4">
              <div className="h-6 w-32 rounded-full bg-[#E8DFC9]/50" />
              <div className="h-10 w-3/4 rounded-xl bg-[#E8DFC9]/60" />
              <div className="h-5 w-1/2 rounded-xl bg-[#E8DFC9]/45" />
              <div className="h-14 w-1/3 rounded-xl bg-[#E8DFC9]/50" />
              <div className="h-32 w-full rounded-2xl bg-[#E8DFC9]/40" />
            </div>
          </div>
        </div>
      </main>
    )
  }

  // ERROR STATE (Network / 500)
  if (error) {
    return (
      <main className="flex-1 w-full bg-[#FFF8EF] py-16 sm:py-24">
        <div className="max-w-xl mx-auto px-4 text-center">
          <div
            role="alert"
            className="bg-[#FFFDF9] rounded-3xl border border-[#F4775B]/40 p-8 sm:p-10 space-y-5"
          >
            <h1 className="text-2xl font-black text-[#25272B]">
              Không thể tải thông tin sách
            </h1>
            <p className="text-sm text-[#25272B]/70">{error}</p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={loadBook}
                className="px-6 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
              >
                Thử lại
              </button>
              <a
                href="#/books"
                className="px-6 py-2.5 rounded-xl border border-[#E8DFC9] bg-white text-[#25272B] text-xs sm:text-sm font-semibold hover:border-[#3457E5]"
              >
                Quay lại danh sách
              </a>
            </div>
          </div>
        </div>
      </main>
    )
  }

  // NOT FOUND STATE (404 / HIDDEN / Invalid ID)
  if (notFound || !book) {
    return (
      <main className="flex-1 w-full bg-[#FFF8EF] py-16 sm:py-24">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <div className="w-20 h-20 mx-auto rounded-3xl bg-[#FFF0E6] text-[#F4775B] flex items-center justify-center border border-[#F4775B]/25">
            <svg
              className="w-10 h-10"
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

          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-widest text-[#F4775B]">
              404 • BOOK NOT FOUND
            </p>
            <h1 className="text-3xl sm:text-4xl font-black text-[#25272B] tracking-tight">
              Không tìm thấy cuốn sách này.
            </h1>
            <p className="text-sm sm:text-base text-[#25272B]/70 max-w-md mx-auto leading-relaxed">
              Cuốn sách có mã{' '}
              <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-white border border-[#E8DFC9] font-bold text-[#3457E5]">
                "{bookId}"
              </span>{' '}
              không tồn tại hoặc hiện không còn mở bán công khai.
            </p>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href="#/books"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-sm font-bold shadow-xs transition-colors"
            >
              <span>Quay lại tủ sách</span>
            </a>

            <a
              href="#/discover"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-[#E8DFC9] bg-white text-[#25272B] text-sm font-semibold hover:border-[#3457E5] transition-colors"
            >
              <span>Trang chủ</span>
            </a>
          </div>
        </div>
      </main>
    )
  }

  const authorsDisplay =
    book.authors.length > 0
      ? book.authors.map((a) => a.name).join(', ')
      : 'Đang cập nhật tác giả'
  const isOutOfStock = book.availableStock <= 0
  const isStaffOrAdmin =
    authStatus === 'authenticated' && (user?.role === 'Staff' || user?.role === 'Admin')
  const isCustomer = authStatus === 'authenticated' && user?.role === 'Customer'
  const isAdding = pendingBookIds.includes(book.id)
  const maxSelectableQty = Math.max(1, Math.min(book.availableStock, MAX_CART_ITEM_QUANTITY))
  const categoryHref = `#/books?category=${encodeURIComponent(book.categorySlug)}`

  const handleAddToCart = async () => {
    if (isOutOfStock || isAdding || isStaffOrAdmin) return
    setCartFeedback(null)

    if (!isCustomer) {
      const returnHash = `#/books/${book.id}`
      window.location.hash = `#/login?redirect=${encodeURIComponent(returnHash)}`
      return
    }

    const safeQty = Math.min(Math.max(1, Math.trunc(addQuantity)), maxSelectableQty)
    const result = await addToCart(book.id, safeQty)
    if (result.ok) {
      setCartFeedback({
        type: 'success',
        message: `Đã thêm ${safeQty} cuốn "${book.title}" vào giỏ hàng.`,
      })
    } else {
      setCartFeedback({
        type: 'error',
        message: result.message || 'Không thể thêm sách vào giỏ hàng.',
      })
    }
  }

  return (
    <main className="flex-1 w-full bg-[#FFF8EF] py-10 sm:py-14 md:py-18">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-12">
        {/* BREADCRUMB */}
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-xs sm:text-sm text-[#25272B]/60 font-medium flex-wrap"
        >
          <a href="#/discover" className="hover:text-[#3457E5] hover:underline transition-colors">
            Trang chủ
          </a>
          <span aria-hidden="true">/</span>
          <a href="#/books" className="hover:text-[#3457E5] hover:underline transition-colors">
            Sách
          </a>
          <span aria-hidden="true">/</span>
          <a href={categoryHref} className="hover:text-[#3457E5] hover:underline transition-colors">
            {book.categoryName}
          </a>
          <span aria-hidden="true">/</span>
          <span className="text-[#25272B] font-bold truncate max-w-xs sm:max-w-sm">
            {book.title}
          </span>
        </nav>

        {/* MAIN PRODUCT AREA */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* LEFT COLUMN: Cover Presentation */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="relative w-full max-w-md aspect-[2/3] rounded-3xl bg-[#FAF7F0] border border-[#E8DFC9] p-6 sm:p-8 flex flex-col justify-between shadow-md border-l-8 border-l-[#25272B]/20 overflow-hidden">
              {book.coverImageUrl ? (
                <img
                  src={book.coverImageUrl}
                  alt={book.title}
                  className="w-full h-full object-cover rounded-2xl"
                />
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-block text-xs font-extrabold tracking-wider uppercase px-3 py-1 rounded-md border ${
                        isOutOfStock
                          ? 'bg-[#F4775B]/15 text-[#C0421F] border-[#F4775B]/30'
                          : 'bg-[#B9DDCC]/40 text-[#1B4332] border-[#2D6A4F]/25'
                      }`}
                    >
                      {isOutOfStock ? 'Hết hàng' : `Còn ${book.availableStock} cuốn`}
                    </span>
                    <span className="text-xs font-bold text-[#25272B]/60 truncate max-w-[140px]">
                      {book.categoryName}
                    </span>
                  </div>

                  <div className="my-auto space-y-3 py-6">
                    <div className="w-full h-44 sm:h-52 rounded-2xl bg-[#3457E5] p-5 flex flex-col justify-end border border-white/20 shadow-xs">
                      <span className="text-xs font-black uppercase tracking-widest text-[#F5D66B] block">
                        BOOKLY EDITION
                      </span>
                      <div className="w-8 h-0.5 bg-white/40 my-2" />
                      <span className="text-[10px] text-white/80 italic">
                        {book.publisherName || 'BOOKLY Curated'}
                      </span>
                    </div>

                    <div className="text-center pt-2">
                      <h2 className="text-lg sm:text-xl font-black text-[#25272B] leading-tight">
                        {book.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-[#25272B]/70 font-medium mt-1">
                        {authorsDisplay}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E8DFC9] flex items-center justify-between text-[10px] font-mono text-[#25272B]/50">
                    <span>{book.isbn ? `ISBN ${book.isbn}` : 'BOOKLY'}</span>
                    <span>2:3</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Book Information */}
          <div className="lg:col-span-7 space-y-6 sm:space-y-8">
            <div className="flex items-center gap-3 flex-wrap">
              <a
                href={categoryHref}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#3457E5]/10 text-[#3457E5] border border-[#3457E5]/20 text-xs font-bold uppercase tracking-wider hover:bg-[#3457E5]/15 transition-colors"
              >
                {book.categoryName}
              </a>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                  isOutOfStock
                    ? 'bg-[#F4775B]/15 text-[#C0421F] border-[#F4775B]/30'
                    : 'bg-[#B9DDCC]/40 text-[#1B4332] border-[#2D6A4F]/25'
                }`}
              >
                {isOutOfStock ? 'Tạm hết hàng' : `Còn ${book.availableStock} cuốn trong kho`}
              </span>
            </div>

            <div className="space-y-2">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#25272B] tracking-tight leading-tight">
                {book.title}
              </h1>
              <p className="text-base sm:text-lg text-[#25272B]/75 font-medium">
                Tác giả: <span className="font-bold text-[#25272B]">{authorsDisplay}</span>
              </p>
            </div>

            <div className="pt-2 pb-4 border-y border-[#E8DFC9] flex items-baseline gap-3 flex-wrap">
              <span className="text-3xl sm:text-4xl font-black text-[#25272B]">
                {formatPriceVnd(book.price)}
              </span>
            </div>

            {/* Metadata Grid */}
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-[#FFFDF9] p-4 rounded-2xl border border-[#E8DFC9]">
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wider text-[#25272B]/55">
                  ISBN
                </dt>
                <dd className="text-xs sm:text-sm font-mono font-bold text-[#25272B] mt-1">
                  {book.isbn || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wider text-[#25272B]/55">
                  Nhà xuất bản
                </dt>
                <dd className="text-xs sm:text-sm font-bold text-[#25272B] mt-1">
                  {book.publisherName || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wider text-[#25272B]/55">
                  Năm xuất bản
                </dt>
                <dd className="text-xs sm:text-sm font-bold text-[#25272B] mt-1">
                  {book.publicationYear ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wider text-[#25272B]/55">
                  Số trang
                </dt>
                <dd className="text-xs sm:text-sm font-bold text-[#25272B] mt-1">
                  {book.pages ? `${book.pages} trang` : '—'}
                </dd>
              </div>
            </dl>

            {/* Description */}
            <div className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#25272B]">
                Giới thiệu tác phẩm
              </h2>
              <p className="text-sm sm:text-base text-[#25272B]/85 leading-relaxed bg-white/70 p-4 rounded-2xl border border-[#E8DFC9]">
                {book.description || 'Chưa có mô tả chi tiết cho cuốn sách này.'}
              </p>
            </div>

            {/* Add to Cart & Navigation Actions */}
            {!isStaffOrAdmin && (
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  {isCustomer && !isOutOfStock && (
                    <div className="inline-flex items-center border border-[#E8DFC9] rounded-xl bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setAddQuantity((q) => Math.max(1, q - 1))}
                        disabled={addQuantity <= 1 || isAdding}
                        aria-label="Giảm số lượng"
                        className="w-10 h-11 flex items-center justify-center text-[#25272B] hover:bg-[#FFF8EF] disabled:opacity-35 cursor-pointer font-bold text-lg"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={maxSelectableQty}
                        value={addQuantity}
                        onChange={(e) => {
                          const val = Number(e.target.value)
                          if (Number.isInteger(val) && val >= 1) {
                            setAddQuantity(Math.min(val, maxSelectableQty))
                          }
                        }}
                        disabled={isAdding}
                        aria-label="Số lượng muốn mua"
                        className="w-14 h-11 text-center text-sm font-bold text-[#25272B] focus:outline-hidden"
                      />
                      <button
                        type="button"
                        onClick={() => setAddQuantity((q) => Math.min(maxSelectableQty, q + 1))}
                        disabled={addQuantity >= maxSelectableQty || isAdding}
                        aria-label="Tăng số lượng"
                        className="w-10 h-11 flex items-center justify-center text-[#25272B] hover:bg-[#FFF8EF] disabled:opacity-35 cursor-pointer font-bold text-lg"
                      >
                        +
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleAddToCart()}
                    disabled={isOutOfStock || isAdding}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-sm font-bold shadow-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isAdding
                      ? 'Đang thêm...'
                      : isOutOfStock
                        ? 'Tạm hết hàng'
                        : 'Thêm vào giỏ hàng'}
                  </button>

                  {isCustomer && (
                    <a
                      href="#/cart"
                      className="inline-flex items-center justify-center px-5 py-3.5 rounded-2xl border border-[#E8DFC9] bg-white hover:border-[#3457E5] text-[#25272B] text-sm font-semibold transition-colors"
                    >
                      Xem giỏ hàng
                    </a>
                  )}
                </div>

                {cartFeedback && (
                  <div
                    role="status"
                    className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
                      cartFeedback.type === 'success'
                        ? 'bg-[#B9DDCC]/35 border-[#2D6A4F]/30 text-[#1B4332]'
                        : 'bg-[#F4775B]/15 border-[#F4775B]/35 text-[#C0421F]'
                    }`}
                  >
                    {cartFeedback.message}
                  </div>
                )}
              </div>
            )}

            {/* Navigation Actions */}
            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <a
                href="#/books"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl border border-[#E8DFC9] bg-white hover:border-[#3457E5] text-[#25272B] text-sm font-bold transition-colors"
              >
                <span>Khám phá thêm sách khác</span>
              </a>
              <a
                href={categoryHref}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl border border-[#E8DFC9] bg-white hover:border-[#3457E5] text-[#25272B] text-sm font-semibold transition-colors"
              >
                <span>Xem sách cùng thể loại</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
