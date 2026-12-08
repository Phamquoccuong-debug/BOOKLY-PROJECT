import { useState, type FormEvent } from 'react'
import { useCart } from '../../context/useCart'
import { useAuth } from '../../context/useAuth'

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const { totalQuantity: cartItemCount } = useCart()
  const { user, status: authStatus, logout } = useAuth()

  const navLinks = [
    { label: 'Trang chủ', href: '#/discover' },
    { label: 'Mục lục', href: '#/books' },
    ...(authStatus === 'authenticated' && user?.role === 'Customer'
      ? [{ label: 'Đơn hàng', href: '#/orders' }]
      : [{ label: 'Thể loại', href: '#categories' }]),
    ...(authStatus === 'authenticated' && user?.role === 'Admin'
      ? [{ label: 'QL Danh mục', href: '#/admin/categories' }]
      : []),
    ...(authStatus === 'authenticated' && (user?.role === 'Admin' || user?.role === 'Staff')
      ? [
          { label: 'QL Sách', href: '#/admin/books' },
          { label: 'QL Kho', href: '#/admin/inventory' },
          { label: 'QL Đơn hàng', href: '#/admin/orders' },
          { label: 'Phí ship', href: '#/admin/settings' },
        ]
      : []),
  ]

  const handleMobileNavClick = () => {
    setMobileMenuOpen(false)
  }

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = searchQuery.trim()
    setMobileMenuOpen(false)
    window.location.hash = trimmed
      ? `#/books?search=${encodeURIComponent(trimmed)}`
      : '#/books'
  }

  const handleLogout = async () => {
    if (isLoggingOut) return
    setIsLoggingOut(true)
    setLogoutError(null)

    try {
      const res = await logout()
      if (res.success) {
        setMobileMenuOpen(false)
        window.location.hash = '#/discover'
      } else {
        setLogoutError(res.message)
      }
    } finally {
      setIsLoggingOut(false)
    }
  }

  const cartBadgeText = String(cartItemCount).padStart(2, '0')

  return (
    <header className="sticky top-0 z-50 bg-[#F8F8F5] border-b-[1.5px] border-[#111111]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-18 gap-4">
          {/* LEFT: Swiss Logotype */}
          <a
            href="#/discover"
            className="inline-flex items-center gap-2.5 shrink-0 focus:outline-hidden focus:ring-1 focus:ring-[#111111]"
            aria-label="Trang chủ BOOKLY"
          >
            <span className="text-xl sm:text-2xl font-black tracking-tighter text-[#111111]">
              BOOKLY
            </span>
            <span className="font-mono text-[10px] font-semibold tracking-wider px-1.5 py-0.5 bg-[#111111] text-[#F8F8F5]">
              VN/26
            </span>
          </a>

          {/* CENTER: Ruled Navigation */}
          <nav className="hidden lg:flex items-center gap-7" aria-label="Menu chính">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="text-xs font-bold uppercase tracking-[0.12em] text-[#111111] hover:text-[#D9381E] transition-colors"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* RIGHT: Search, Auth & Cart */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Desktop Search */}
            <form onSubmit={handleSearchSubmit} className="hidden md:flex items-stretch">
              <input
                id="header-search"
                name="search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm sách, tác giả..."
                aria-label="Tìm kiếm sách"
                className="w-44 xl:w-56 px-3 py-1.5 text-xs bg-white text-[#111111] placeholder:text-[#6B6A65] border border-[#111111] rounded-none focus:outline-hidden focus:border-[#D9381E] transition-colors"
              />
              <button
                type="submit"
                aria-label="Thực hiện tìm kiếm"
                className="px-2.5 bg-[#111111] hover:bg-[#D9381E] text-[#F8F8F5] text-xs font-mono transition-colors cursor-pointer"
              >
                &rarr;
              </button>
            </form>

            {/* Desktop Auth */}
            {authStatus === 'loading' ? (
              <div
                className="hidden sm:block h-8 w-24 bg-[#E6E4DC] animate-pulse"
                aria-hidden="true"
              />
            ) : authStatus === 'authenticated' && user ? (
              <div className="hidden sm:inline-flex items-center border border-[#111111] bg-white">
                <div className="px-2.5 py-1.5 flex items-center gap-2 border-r border-[#D4D1C7]">
                  <span className="text-xs font-bold text-[#111111] max-w-[110px] truncate">
                    {user.fullName}
                  </span>
                  <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 bg-[#F0EFEA] text-[#111111] border border-[#D4D1C7]">
                    {user.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="px-2.5 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-[#111111] hover:bg-[#D9381E] hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
                  title="Đăng xuất khỏi tài khoản"
                  aria-label="Đăng xuất"
                >
                  {isLoggingOut ? '...' : 'Thoát'}
                </button>
              </div>
            ) : (
              <a
                href="#/login"
                className="hidden sm:inline-flex items-center px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.1em] border border-[#111111] text-[#111111] hover:bg-[#111111] hover:text-[#F8F8F5] transition-colors"
              >
                Đăng nhập
              </a>
            )}

            {/* Customer Cart Counter */}
            {authStatus === 'authenticated' && user?.role === 'Customer' && (
              <a
                href="#/cart"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-xs font-bold uppercase border transition-colors ${
                  cartItemCount > 0
                    ? 'bg-[#D9381E] border-[#D9381E] text-white hover:bg-[#111111] hover:border-[#111111]'
                    : 'bg-white border-[#111111] text-[#111111] hover:bg-[#111111] hover:text-[#F8F8F5]'
                }`}
                aria-label={`Giỏ hàng${cartItemCount > 0 ? ` với ${cartItemCount} sản phẩm` : ' (trống)'}`}
              >
                <span>Giỏ</span>
                <span className="tabular-nums">[{cartBadgeText}]</span>
              </a>
            )}

            {/* Mobile Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden px-2.5 py-1.5 border border-[#111111] font-mono text-xs font-bold uppercase text-[#111111] hover:bg-[#111111] hover:text-[#F8F8F5] transition-colors cursor-pointer"
              aria-label={mobileMenuOpen ? 'Đóng menu' : 'Mở menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? 'Đóng' : 'Menu'}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#111111] py-5 space-y-5">
            <form onSubmit={handleSearchSubmit} className="flex items-stretch">
              <input
                id="mobile-header-search"
                name="mobileSearch"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm sách, tác giả, ISBN..."
                aria-label="Tìm kiếm sách trên di động"
                className="flex-1 px-3.5 py-2.5 text-sm bg-white text-[#111111] placeholder:text-[#6B6A65] border border-[#111111] rounded-none focus:outline-hidden"
              />
              <button
                type="submit"
                className="px-4 bg-[#D9381E] text-white text-xs font-mono font-bold uppercase tracking-wider cursor-pointer"
              >
                Tìm
              </button>
            </form>

            <nav className="divide-y divide-[#D4D1C7] border-y border-[#D4D1C7]" aria-label="Menu di động">
              {navLinks.map((link, idx) => (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={handleMobileNavClick}
                  className="flex items-center justify-between py-3 text-xs font-bold uppercase tracking-[0.12em] text-[#111111] hover:text-[#D9381E]"
                >
                  <span>{link.label}</span>
                  <span className="font-mono text-[11px] text-[#6B6A65]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                </a>
              ))}
            </nav>

            <div>
              {authStatus === 'loading' ? (
                <div className="h-10 w-full bg-[#E6E4DC] animate-pulse" aria-hidden="true" />
              ) : authStatus === 'authenticated' && user ? (
                <div className="border border-[#111111] bg-white p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#111111] truncate">{user.fullName}</p>
                      <p className="text-xs text-[#6B6A65] truncate">{user.email}</p>
                    </div>
                    <span className="font-mono text-[10px] uppercase px-2 py-0.5 bg-[#F0EFEA] border border-[#D4D1C7] shrink-0">
                      {user.role}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="w-full py-2.5 border border-[#111111] bg-[#F8F8F5] hover:bg-[#D9381E] hover:border-[#D9381E] hover:text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isLoggingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}
                  </button>
                </div>
              ) : (
                <a
                  href="#/login"
                  onClick={handleMobileNavClick}
                  className="block w-full py-3 text-center bg-[#111111] hover:bg-[#D9381E] text-[#F8F8F5] text-xs font-bold uppercase tracking-[0.12em] transition-colors"
                >
                  Đăng nhập
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      {logoutError && (
        <div
          role="alert"
          className="bg-[#D9381E] text-white px-4 py-2 text-xs font-medium"
        >
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <span>{logoutError}</span>
            <button
              type="button"
              onClick={() => setLogoutError(null)}
              className="font-mono font-bold px-1.5 cursor-pointer"
              aria-label="Đóng thông báo"
            >
              [×]
            </button>
          </div>
        </div>
      )}
    </header>
  )
}
