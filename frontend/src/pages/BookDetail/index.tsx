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

  if (loading) {
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 animate-pulse">
            <div className="lg:col-span-5">
              <div className="w-full max-w-md aspect-[2/3] bg-[#E6E4DC]" />
            </div>
            <div className="lg:col-span-7 space-y-5 py-2">
              <div className="h-4 w-32 bg-[#ECEAE3]" />
              <div className="h-10 w-3/4 bg-[#E6E4DC]" />
              <div className="h-5 w-1/2 bg-[#ECEAE3]" />
              <div className="h-14 w-1/3 bg-[#E6E4DC]" />
              <div className="h-28 w-full bg-[#ECEAE3]" />
            </div>
          </div>
        </div>
      </main>
    )
  }

  if (error) {
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-16">
        <div className="max-w-xl mx-auto px-4">
          <div
            role="alert"
            className="border-[1.5px] border-[#D9381E] bg-white p-8 space-y-5"
          >
            <p className="font-mono text-xs uppercase tracking-widest text-[#D9381E]">LỖI TẢI DỮ LIỆU</p>
            <h1 className="text-2xl font-black uppercase text-[#111111]">
              Không thể tải thông tin sách
            </h1>
            <p className="text-sm text-[#555550]">{error}</p>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => void loadBook()}
                className="px-5 py-2.5 bg-[#111111] hover:bg-[#D9381E] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                Thử lại
              </button>
              <a
                href="#/books"
                className="px-5 py-2.5 border border-[#111111] bg-white text-[#111111] font-mono text-xs font-bold uppercase tracking-wider hover:bg-[#111111] hover:text-white transition-colors"
              >
                Quay lại mục lục
              </a>
            </div>
          </div>
        </div>
      </main>
    )
  }

  if (notFound || !book) {
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-16 sm:py-24">
        <div className="max-w-2xl mx-auto px-4">
          <div className="border-[1.5px] border-[#111111] bg-white p-8 sm:p-12 space-y-6">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#D9381E]">
              404 / KHÔNG TÌM THẤY ĐẦU SÁCH
            </p>
            <h1 className="text-3xl sm:text-4xl font-black uppercase text-[#111111] tracking-tight">
              Đầu sách không tồn tại.
            </h1>
            <p className="text-sm text-[#555550] leading-relaxed">
              Mã sách{' '}
              <span className="font-mono text-xs px-2 py-0.5 bg-[#F0EFEA] border border-[#D4D1C7] font-bold text-[#111111]">
                {bookId}
              </span>{' '}
              không tồn tại hoặc hiện không còn mở bán công khai.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <a
                href="#/books"
                className="px-6 py-3 bg-[#111111] hover:bg-[#D9381E] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors"
              >
                Về mục lục sách
              </a>
              <a
                href="#/discover"
                className="px-6 py-3 border border-[#111111] bg-white text-[#111111] hover:bg-[#111111] hover:text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors"
              >
                Trang chủ
              </a>
            </div>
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
    <main className="flex-1 w-full bg-[#F8F8F5] py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="pb-4 border-b border-[#D4D1C7] flex items-center gap-2 font-mono text-xs text-[#555550] uppercase flex-wrap"
        >
          <a href="#/discover" className="hover:text-[#D9381E] transition-colors">
            Trang chủ
          </a>
          <span aria-hidden="true">/</span>
          <a href="#/books" className="hover:text-[#D9381E] transition-colors">
            Mục lục
          </a>
          <span aria-hidden="true">/</span>
          <a href={categoryHref} className="hover:text-[#D9381E] transition-colors">
            {book.categoryName}
          </a>
          <span aria-hidden="true">/</span>
          <span className="text-[#111111] font-bold truncate max-w-xs sm:max-w-md">
            #{String(book.id).padStart(3, '0')}
          </span>
        </nav>

        {/* Main 12-Col Swiss Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 border-[1.5px] border-[#111111] bg-white">
          {/* Left: Framed Cover */}
          <div className="lg:col-span-5 bg-[#F0EFEA] p-6 sm:p-10 lg:border-r-[1.5px] lg:border-[#111111] flex flex-col justify-between gap-6">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider">
              <span className="text-[#555550]">MÃ #{String(book.id).padStart(4, '0')}</span>
              <span className={isOutOfStock ? 'text-[#D9381E] font-bold' : 'text-[#111111] font-bold'}>
                {isOutOfStock ? 'HẾT HÀNG' : `CÒN ${book.availableStock} CUỐN`}
              </span>
            </div>

            <div className="w-full max-w-sm mx-auto aspect-[2/3] border border-[#111111] bg-[#1B1B1A] overflow-hidden">
              {book.coverImageUrl ? (
                <img
                  src={book.coverImageUrl}
                  alt={book.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full p-6 flex flex-col justify-between bg-[#1B1B1A] text-[#F8F8F5]">
                  <span className="font-mono text-xs uppercase tracking-widest text-white/60">
                    {book.categoryName}
                  </span>
                  <div className="space-y-3 my-auto">
                    <div className="w-10 h-0.5 bg-[#D9381E]" />
                    <h2 className="text-xl font-bold leading-snug">{book.title}</h2>
                    <p className="text-xs text-white/70">{authorsDisplay}</p>
                  </div>
                  <div className="pt-3 border-t border-white/15 flex items-center justify-between font-mono text-[10px] text-white/55">
                    <span>{book.isbn ? `ISBN ${book.isbn}` : 'BOOKLY'}</span>
                    <span>2:3</span>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#D4D1C7] flex items-center justify-between font-mono text-[11px] text-[#555550]">
              <span>{book.publisherName || 'BOOKLY'}</span>
              <span>{book.publicationYear ?? '—'}</span>
            </div>
          </div>

          {/* Right: Information & Purchase */}
          <div className="lg:col-span-7 p-6 sm:p-10 space-y-7 border-t-[1.5px] lg:border-t-0 border-[#111111]">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <a
                href={categoryHref}
                className="font-mono text-xs font-bold uppercase tracking-widest text-[#111111] border-b border-[#111111] hover:text-[#D9381E] hover:border-[#D9381E] transition-colors"
              >
                {book.categoryName}
              </a>
              <span
                className={`font-mono text-xs font-bold uppercase px-2.5 py-1 border ${
                  isOutOfStock
                    ? 'border-[#D9381E] text-[#D9381E]'
                    : 'border-[#111111] text-[#111111]'
                }`}
              >
                {isOutOfStock ? 'Tạm hết hàng' : `Còn ${book.availableStock} cuốn trong kho`}
              </span>
            </div>

            <div className="space-y-2">
              <h1 className="text-3xl sm:text-4xl font-black text-[#111111] tracking-tight leading-tight">
                {book.title}
              </h1>
              <p className="text-sm sm:text-base text-[#555550]">
                Tác giả: <span className="font-bold text-[#111111]">{authorsDisplay}</span>
              </p>
            </div>

            <div className="py-4 border-y-[1.5px] border-[#111111] flex items-baseline justify-between gap-4">
              <span className="font-mono text-xs uppercase tracking-wider text-[#555550]">Giá bán</span>
              <span className="font-mono text-3xl sm:text-4xl font-bold text-[#111111] tabular-nums">
                {formatPriceVnd(book.price)}
              </span>
            </div>

            {/* Metadata Grid */}
            <dl className="grid grid-cols-2 sm:grid-cols-4 border-t border-l border-[#D4D1C7]">
              <div className="p-3.5 border-r border-b border-[#D4D1C7]">
                <dt className="font-mono text-[10px] uppercase tracking-wider text-[#555550]">ISBN</dt>
                <dd className="font-mono text-xs font-bold text-[#111111] mt-1 break-all">
                  {book.isbn || '—'}
                </dd>
              </div>
              <div className="p-3.5 border-r border-b border-[#D4D1C7]">
                <dt className="font-mono text-[10px] uppercase tracking-wider text-[#555550]">Nhà xuất bản</dt>
                <dd className="text-xs font-bold text-[#111111] mt-1">{book.publisherName || '—'}</dd>
              </div>
              <div className="p-3.5 border-r border-b border-[#D4D1C7]">
                <dt className="font-mono text-[10px] uppercase tracking-wider text-[#555550]">Năm XB</dt>
                <dd className="font-mono text-xs font-bold text-[#111111] mt-1">
                  {book.publicationYear ?? '—'}
                </dd>
              </div>
              <div className="p-3.5 border-r border-b border-[#D4D1C7]">
                <dt className="font-mono text-[10px] uppercase tracking-wider text-[#555550]">Số trang</dt>
                <dd className="font-mono text-xs font-bold text-[#111111] mt-1">
                  {book.pages ? `${book.pages} trang` : '—'}
                </dd>
              </div>
            </dl>

            {/* Description */}
            <div className="space-y-2.5">
              <h2 className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#555550]">
                Giới thiệu tác phẩm
              </h2>
              <p className="text-sm text-[#333330] leading-relaxed bg-[#F8F8F5] p-4 border border-[#D4D1C7]">
                {book.description || 'Chưa có mô tả chi tiết cho đầu sách này.'}
              </p>
            </div>

            {/* Add to Cart Actions */}
            {!isStaffOrAdmin && (
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-stretch gap-3">
                  {isCustomer && !isOutOfStock && (
                    <div className="inline-flex items-center border-[1.5px] border-[#111111] bg-white">
                      <button
                        type="button"
                        onClick={() => setAddQuantity((q) => Math.max(1, q - 1))}
                        disabled={addQuantity <= 1 || isAdding}
                        aria-label="Giảm số lượng"
                        className="w-10 h-11 flex items-center justify-center text-[#111111] hover:bg-[#F0EFEA] disabled:opacity-30 cursor-pointer font-mono font-bold text-base"
                      >
                        −
                      </button>
                      <input
                        id="detail-quantity"
                        name="quantity"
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
                        className="w-14 h-11 text-center font-mono text-sm font-bold text-[#111111] border-x border-[#D4D1C7] focus:outline-hidden"
                      />
                      <button
                        type="button"
                        onClick={() => setAddQuantity((q) => Math.min(maxSelectableQty, q + 1))}
                        disabled={addQuantity >= maxSelectableQty || isAdding}
                        aria-label="Tăng số lượng"
                        className="w-10 h-11 flex items-center justify-center text-[#111111] hover:bg-[#F0EFEA] disabled:opacity-30 cursor-pointer font-mono font-bold text-base"
                      >
                        +
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleAddToCart()}
                    disabled={isOutOfStock || isAdding}
                    className="px-7 py-3 bg-[#D9381E] hover:bg-[#111111] text-white font-mono text-xs font-bold uppercase tracking-[0.14em] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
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
                      className="inline-flex items-center px-5 py-3 border-[1.5px] border-[#111111] bg-white hover:bg-[#111111] hover:text-white text-[#111111] font-mono text-xs font-bold uppercase tracking-wider transition-colors"
                    >
                      Xem giỏ hàng
                    </a>
                  )}
                </div>

                {cartFeedback && (
                  <div
                    role="status"
                    className={`border px-4 py-2.5 text-xs font-medium ${
                      cartFeedback.type === 'success'
                        ? 'bg-[#EEF5F1] border-[#1F4E3D] text-[#1F4E3D]'
                        : 'bg-[#FDF4F3] border-[#D9381E] text-[#D9381E]'
                    }`}
                  >
                    {cartFeedback.message}
                  </div>
                )}
              </div>
            )}

            {/* Back Links */}
            <div className="pt-4 border-t border-[#D4D1C7] flex flex-wrap items-center gap-6 font-mono text-xs font-bold uppercase tracking-wider">
              <a href="#/books" className="text-[#111111] hover:text-[#D9381E] transition-colors">
                &larr; Quay lại mục lục
              </a>
              <a href={categoryHref} className="text-[#555550] hover:text-[#111111] transition-colors">
                Sách cùng thể loại &rarr;
              </a>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
