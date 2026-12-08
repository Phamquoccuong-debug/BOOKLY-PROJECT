import { useState } from 'react'
import { useAuth } from '../../context/useAuth'
import { useCart } from '../../context/useCart'
import { CartItem } from './components/CartItem'
import { OrderSummary } from './components/OrderSummary'

export function CartPage() {
  const { user, status: authStatus } = useAuth()
  const {
    items,
    totalQuantity,
    subtotal,
    loading,
    error,
    pendingBookIds,
    clearing,
    refreshCart,
    updateQuantity,
    removeFromCart,
    clearCart,
  } = useCart()

  const [actionMessage, setActionMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)

  // 1. Auth Loading
  if (authStatus === 'loading') {
    return (
      <main className="flex-1 w-full bg-[#FFF8EF] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] p-10 animate-pulse space-y-4">
            <div className="h-6 w-48 rounded bg-[#E8DFC9]/60" />
            <div className="h-24 rounded-xl bg-[#E8DFC9]/40" />
          </div>
        </div>
      </main>
    )
  }

  // 2. Guest (Unauthenticated)
  if (authStatus === 'unauthenticated') {
    const loginHref = `#/login?redirect=${encodeURIComponent('#/cart')}`
    return (
      <main className="flex-1 w-full bg-[#FFF8EF] py-16 sm:py-24">
        <div className="max-w-xl mx-auto px-4">
          <div className="bg-[#FFFDF9] rounded-3xl border border-[#E8DFC9] p-8 sm:p-10 text-center space-y-5 shadow-xs">
            <p className="text-xs font-bold uppercase tracking-widest text-[#3457E5]">
              GIỎ HÀNG • CUSTOMER ONLY
            </p>
            <h1 className="text-2xl sm:text-3xl font-black text-[#25272B]">
              Vui lòng đăng nhập
            </h1>
            <p className="text-sm text-[#25272B]/70 leading-relaxed">
              Giỏ hàng BOOKLY được lưu đồng bộ theo tài khoản khách hàng. Hãy đăng nhập để xem và
              quản lý giỏ hàng của bạn.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
              <a
                href={loginHref}
                className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-sm font-bold transition-colors"
              >
                Đăng nhập ngay
              </a>
              <a
                href="#/books"
                className="inline-flex items-center justify-center px-6 py-3 rounded-xl border border-[#E8DFC9] bg-white text-[#25272B] text-sm font-semibold hover:border-[#3457E5] transition-colors"
              >
                Khám phá sách
              </a>
            </div>
          </div>
        </div>
      </main>
    )
  }

  // 3. Auth error
  if (authStatus === 'error') {
    return (
      <main className="flex-1 w-full bg-[#FFF8EF] py-16">
        <div className="max-w-xl mx-auto px-4">
          <div className="bg-[#FFFDF9] rounded-2xl border border-[#F4775B]/40 p-8 text-center space-y-4">
            <h1 className="text-xl font-black text-[#25272B]">
              Không thể xác minh phiên đăng nhập
            </h1>
            <p className="text-sm text-[#25272B]/70">
              Vui lòng kiểm tra kết nối tới máy chủ và tải lại trang.
            </p>
          </div>
        </div>
      </main>
    )
  }

  // 4. Staff / Admin forbidden
  if (user?.role !== 'Customer') {
    return (
      <main className="flex-1 w-full bg-[#FFF8EF] py-16 sm:py-24">
        <div className="max-w-xl mx-auto px-4">
          <div className="bg-[#FFFDF9] rounded-3xl border border-[#F4775B]/35 p-8 sm:p-10 text-center space-y-5 shadow-xs">
            <p className="text-xs font-bold uppercase tracking-widest text-[#F4775B]">
              403 • CUSTOMER ONLY
            </p>
            <h1 className="text-2xl sm:text-3xl font-black text-[#25272B]">
              Tài khoản quản trị không dùng giỏ hàng
            </h1>
            <p className="text-sm text-[#25272B]/70 leading-relaxed">
              Chức năng giỏ hàng chỉ dành cho tài khoản <strong>Customer</strong>. Tài khoản hiện
              tại ({user?.role}) không được sử dụng giỏ hàng mua sắm.
            </p>
            <div className="pt-2">
              <a
                href="#/discover"
                className="inline-flex items-center px-6 py-3 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-sm font-bold transition-colors"
              >
                Quay về trang chủ
              </a>
            </div>
          </div>
        </div>
      </main>
    )
  }

  const handleUpdateQuantity = async (bookId: number, quantity: number) => {
    setActionMessage(null)
    const res = await updateQuantity(bookId, quantity)
    if (!res.ok) {
      setActionMessage({
        type: 'error',
        text: res.message || 'Không thể cập nhật số lượng.',
      })
    }
  }

  const handleRemove = async (bookId: number) => {
    setActionMessage(null)
    const res = await removeFromCart(bookId)
    if (res.ok) {
      setActionMessage({ type: 'success', text: 'Đã xóa sản phẩm khỏi giỏ hàng.' })
    } else {
      setActionMessage({
        type: 'error',
        text: res.message || 'Không thể xóa sản phẩm khỏi giỏ hàng.',
      })
    }
  }

  const handleConfirmClear = async () => {
    setActionMessage(null)
    const res = await clearCart()
    setConfirmClear(false)
    if (res.ok) {
      setActionMessage({ type: 'success', text: 'Đã xóa toàn bộ sản phẩm trong giỏ hàng.' })
    } else {
      setActionMessage({
        type: 'error',
        text: res.message || 'Không thể xóa toàn bộ giỏ hàng.',
      })
    }
  }

  const isEmpty = items.length === 0
  const hasUnavailableItems = items.some((item) => !item.isAvailable)

  return (
    <main className="flex-1 w-full bg-[#FFF8EF] py-10 sm:py-14 md:py-18">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Page header */}
        <div className="mb-8 sm:mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#3457E5] mb-2">
              GIỎ HÀNG CỦA BẠN • BOOKLY
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#25272B] tracking-tight leading-tight">
              Giỏ hàng của bạn.
            </h1>
          </div>

          <button
            type="button"
            onClick={() => void refreshCart()}
            disabled={loading}
            className="self-start sm:self-auto px-4 py-2 rounded-xl border border-[#E8DFC9] bg-white hover:border-[#3457E5] text-xs font-semibold text-[#25272B] disabled:opacity-50 cursor-pointer"
          >
            Làm mới
          </button>
        </div>

        {actionMessage && (
          <div
            role="status"
            className={`mb-6 rounded-2xl border px-4 py-3 text-sm font-semibold flex items-center justify-between gap-3 ${
              actionMessage.type === 'success'
                ? 'bg-[#B9DDCC]/35 border-[#2D6A4F]/30 text-[#1B4332]'
                : 'bg-[#F4775B]/15 border-[#F4775B]/35 text-[#C0421F]'
            }`}
          >
            <span>{actionMessage.text}</span>
            <button
              type="button"
              onClick={() => setActionMessage(null)}
              className="text-xs font-bold px-2 py-1 rounded hover:bg-black/5 cursor-pointer"
              aria-label="Đóng thông báo"
            >
              ✕
            </button>
          </div>
        )}

        {loading ? (
          <div className="bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] p-6 space-y-4 animate-pulse">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="h-24 rounded-xl bg-[#E8DFC9]/45" />
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="bg-[#FFFDF9] rounded-2xl border border-[#F4775B]/40 p-8 text-center space-y-4"
          >
            <h2 className="text-lg font-bold text-[#25272B]">Không thể tải giỏ hàng</h2>
            <p className="text-sm text-[#25272B]/70">{error}</p>
            <button
              type="button"
              onClick={() => void refreshCart()}
              className="px-5 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs font-bold cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        ) : isEmpty ? (
          /* ── EMPTY STATE ─────────────────────────────────────────────── */
          <div className="flex flex-col items-center justify-center py-20 sm:py-28 text-center space-y-6">
            <div className="w-24 h-24 rounded-3xl bg-white border border-[#E8DFC9] flex items-center justify-center shadow-xs">
              <svg
                className="w-12 h-12 text-[#25272B]/30"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-2Z" />
                <path d="M3 6h18" />
                <path d="M16 10a4 4 0 0 1-8 0" />
              </svg>
            </div>

            <div className="space-y-2">
              <h2 className="text-xl sm:text-2xl font-black text-[#25272B]">
                Giỏ hàng đang trống.
              </h2>
              <p className="text-sm text-[#25272B]/60 max-w-sm leading-relaxed">
                Hãy khám phá danh mục sách và thêm những tựa sách bạn yêu thích vào giỏ.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <a
                href="#/books"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-sm font-bold shadow-xs transition-colors"
              >
                <span>Khám phá sách</span>
              </a>
              <a
                href="#/discover"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-[#E8DFC9] bg-white text-[#25272B] text-sm font-semibold hover:border-[#3457E5] transition-colors"
              >
                <span>Trang chủ</span>
              </a>
            </div>
          </div>
        ) : (
          /* ── CART WITH ITEMS ─────────────────────────────────────────── */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Left column: Cart item list */}
            <div className="lg:col-span-7 xl:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-2 pb-4 border-b border-[#E8DFC9]">
                <span className="text-sm font-bold text-[#25272B]">
                  {totalQuantity} sản phẩm
                </span>

                {confirmClear ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#C0421F]">
                      Xác nhận xóa toàn bộ?
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleConfirmClear()}
                      disabled={clearing}
                      className="px-3 py-1 rounded-lg bg-[#F4775B] hover:bg-[#C0421F] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                    >
                      {clearing ? 'Đang xóa...' : 'Xác nhận'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      disabled={clearing}
                      className="px-3 py-1 rounded-lg border border-[#E8DFC9] bg-white text-xs font-semibold text-[#25272B] cursor-pointer"
                    >
                      Hủy
                    </button>
                  </div>
                ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      disabled={clearing || pendingBookIds.length > 0}
                      className="text-xs font-semibold text-[#25272B]/55 hover:text-[#F4775B] disabled:opacity-45 transition-colors cursor-pointer"
                    >
                      Xóa tất cả
                    </button>
                )}
              </div>

              <div>
                {items.map((item) => (
                  <CartItem
                    key={item.bookId}
                    item={item}
                    pending={clearing || pendingBookIds.includes(item.bookId)}
                    onUpdateQuantity={handleUpdateQuantity}
                    onRemove={handleRemove}
                  />
                ))}
              </div>

              <div className="mt-6">
                <a
                  href="#/books"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#3457E5] hover:underline underline-offset-2 transition-colors"
                >
                  <span>← Tiếp tục mua sắm</span>
                </a>
              </div>
            </div>

            {/* Right column: Order summary */}
            <div className="lg:col-span-5 xl:col-span-4">
              <OrderSummary
                totalQuantity={totalQuantity}
                subtotal={subtotal}
                isEmpty={isEmpty}
                hasUnavailableItems={hasUnavailableItems}
              />
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
