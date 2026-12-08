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

  if (authStatus === 'loading') {
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="border border-[#D4D1C7] bg-white p-10 animate-pulse space-y-4">
            <div className="h-6 w-48 bg-[#E6E4DC]" />
            <div className="h-24 bg-[#ECEAE3]" />
          </div>
        </div>
      </main>
    )
  }

  if (authStatus === 'unauthenticated') {
    const loginHref = `#/login?redirect=${encodeURIComponent('#/cart')}`
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-16 sm:py-24">
        <div className="max-w-xl mx-auto px-4">
          <div className="border-[1.5px] border-[#111111] bg-white p-8 sm:p-10 space-y-5">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#D9381E]">
              YÊU CẦU ĐĂNG NHẬP
            </p>
            <h1 className="text-2xl sm:text-3xl font-black uppercase text-[#111111]">
              Vui lòng đăng nhập
            </h1>
            <p className="text-sm text-[#555550] leading-relaxed">
              Giỏ hàng BOOKLY được lưu đồng bộ theo tài khoản khách hàng. Đăng nhập để xem và cập nhật giỏ hàng của bạn.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href={loginHref}
                className="px-6 py-3 bg-[#111111] hover:bg-[#D9381E] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors"
              >
                Đăng nhập ngay
              </a>
              <a
                href="#/books"
                className="px-6 py-3 border border-[#111111] bg-white text-[#111111] hover:bg-[#111111] hover:text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors"
              >
                Mục lục sách
              </a>
            </div>
          </div>
        </div>
      </main>
    )
  }

  if (authStatus === 'error') {
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-16">
        <div className="max-w-xl mx-auto px-4">
          <div className="border-[1.5px] border-[#D9381E] bg-white p-8 space-y-3">
            <h1 className="text-xl font-black uppercase text-[#111111]">
              Không thể xác minh phiên đăng nhập
            </h1>
            <p className="text-sm text-[#555550]">
              Vui lòng kiểm tra kết nối tới máy chủ và tải lại trang.
            </p>
          </div>
        </div>
      </main>
    )
  }

  if (user?.role !== 'Customer') {
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-16 sm:py-24">
        <div className="max-w-xl mx-auto px-4">
          <div className="border-[1.5px] border-[#111111] bg-white p-8 sm:p-10 space-y-5">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#D9381E]">
              403 / DÀNH CHO KHÁCH HÀNG
            </p>
            <h1 className="text-2xl sm:text-3xl font-black uppercase text-[#111111]">
              Tài khoản quản trị không dùng giỏ hàng
            </h1>
            <p className="text-sm text-[#555550] leading-relaxed">
              Chức năng giỏ hàng chỉ áp dụng cho tài khoản <strong>Customer</strong>. Tài khoản hiện tại ({user?.role}) không sử dụng giỏ hàng mua sắm.
            </p>
            <div className="pt-2">
              <a
                href="#/discover"
                className="inline-block px-6 py-3 bg-[#111111] hover:bg-[#D9381E] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors"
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
    <main className="flex-1 w-full bg-[#F8F8F5] py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="mb-8 pb-5 border-b-[1.5px] border-[#111111] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#555550]">
              CART / GIỎ HÀNG
            </p>
            <h1 className="text-3xl sm:text-4xl font-black uppercase text-[#111111] tracking-tight">
              Giỏ hàng của bạn
            </h1>
          </div>

          <button
            type="button"
            onClick={() => void refreshCart()}
            disabled={loading}
            className="self-start sm:self-auto px-4 py-2 border border-[#111111] bg-white hover:bg-[#111111] hover:text-white font-mono text-xs font-bold uppercase tracking-wider text-[#111111] disabled:opacity-45 cursor-pointer transition-colors"
          >
            Làm mới
          </button>
        </div>

        {actionMessage && (
          <div
            role="status"
            className={`mb-6 border px-4 py-3 text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${
              actionMessage.type === 'success'
                ? 'bg-[#EEF5F1] border-[#1F4E3D] text-[#1F4E3D]'
                : 'bg-[#FDF4F3] border-[#D9381E] text-[#D9381E]'
            }`}
          >
            <span>{actionMessage.text}</span>
            <button
              type="button"
              onClick={() => setActionMessage(null)}
              className="font-mono text-xs font-bold px-2 cursor-pointer"
              aria-label="Đóng thông báo"
            >
              [×]
            </button>
          </div>
        )}

        {loading ? (
          <div className="border border-[#D4D1C7] bg-white p-6 space-y-4 animate-pulse">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="h-24 bg-[#ECEAE3]" />
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="border-[1.5px] border-[#D9381E] bg-white p-8 space-y-4"
          >
            <h2 className="text-base font-black uppercase text-[#111111]">Không thể tải giỏ hàng</h2>
            <p className="text-sm text-[#555550]">{error}</p>
            <button
              type="button"
              onClick={() => void refreshCart()}
              className="px-5 py-2.5 bg-[#111111] hover:bg-[#D9381E] text-white font-mono text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              Thử lại
            </button>
          </div>
        ) : isEmpty ? (
          <div className="border border-[#111111] bg-white p-12 sm:p-16 text-center space-y-5">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#555550]">
              00 SẢN PHẨM
            </p>
            <h2 className="text-2xl font-black uppercase text-[#111111]">
              Giỏ hàng đang trống.
            </h2>
            <p className="text-sm text-[#555550] max-w-sm mx-auto leading-relaxed">
              Khám phá mục lục sách và thêm những tựa sách bạn cần vào giỏ.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <a
                href="#/books"
                className="px-6 py-3 bg-[#D9381E] hover:bg-[#111111] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors"
              >
                Khám phá sách
              </a>
              <a
                href="#/discover"
                className="px-6 py-3 border border-[#111111] bg-white text-[#111111] hover:bg-[#111111] hover:text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors"
              >
                Trang chủ
              </a>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Item Table */}
            <div className="lg:col-span-7 xl:col-span-8">
              <div className="bg-white border-[1.5px] border-[#111111]">
                <div className="px-5 py-3.5 border-b border-[#111111] bg-[#F0EFEA] flex flex-wrap items-center justify-between gap-3">
                  <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#111111] tabular-nums">
                    {totalQuantity} SẢN PHẨM
                  </span>

                  {confirmClear ? (
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#D9381E]">
                        Xóa toàn bộ?
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleConfirmClear()}
                        disabled={clearing}
                        className="px-3 py-1 bg-[#D9381E] text-white font-mono text-xs font-bold uppercase disabled:opacity-50 cursor-pointer"
                      >
                        {clearing ? '...' : 'Xác nhận'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        disabled={clearing}
                        className="px-3 py-1 border border-[#111111] bg-white font-mono text-xs font-bold uppercase text-[#111111] cursor-pointer"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      disabled={clearing || pendingBookIds.length > 0}
                      className="font-mono text-xs font-bold uppercase text-[#555550] hover:text-[#D9381E] disabled:opacity-45 transition-colors cursor-pointer"
                    >
                      [Xóa tất cả]
                    </button>
                  )}
                </div>

                <div className="px-5">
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
              </div>

              <div className="mt-5">
                <a
                  href="#/books"
                  className="font-mono text-xs font-bold uppercase tracking-wider text-[#111111] hover:text-[#D9381E] transition-colors"
                >
                  &larr; Tiếp tục mua sắm
                </a>
              </div>
            </div>

            {/* Right: Summary */}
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
