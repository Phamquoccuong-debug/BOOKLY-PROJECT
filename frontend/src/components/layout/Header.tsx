import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useCart } from '../../context/useCart'
import { useAuth } from '../../context/useAuth'
import { getActiveCategories } from '../../services/categoryService'
import type { CategoryResponse } from '../../types/category'

function isRouteActive(currentHash: string, href: string): boolean {
  const normalizedHash = currentHash.trim() || '#/'

  if (href === '#/' || href === '#/discover') {
    return (
      normalizedHash === '' ||
      normalizedHash === '#' ||
      normalizedHash === '#/' ||
      normalizedHash === '#/discover' ||
      normalizedHash === '#categories'
    )
  }

  if (href === '#/books') {
    return (
      normalizedHash === '#/books' ||
      normalizedHash === '#books' ||
      normalizedHash.startsWith('#/books?') ||
      normalizedHash.startsWith('#books?') ||
      /^#\/?books\/\d+/.test(normalizedHash)
    )
  }

  if (href === '#/orders') {
    return (
      normalizedHash === '#/orders' ||
      normalizedHash === '#orders' ||
      /^#\/?orders\/\d+/.test(normalizedHash)
    )
  }

  return normalizedHash === href || normalizedHash === href.replace('#/', '#')
}

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false)
  const [categories, setCategories] = useState<CategoryResponse[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [currentHash, setCurrentHash] = useState(() => window.location.hash)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const categoryMenuRef = useRef<HTMLDivElement>(null)

  const { totalQuantity: cartItemCount } = useCart()
  const { user, status: authStatus, logout } = useAuth()

  useEffect(() => {
    const onHashChange = () => {
      setCurrentHash(window.location.hash)
      setCategoryMenuOpen(false)
      setMobileMenuOpen(false)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    let isMounted = true
    async function loadCategories() {
      const res = await getActiveCategories()
      if (isMounted && res.ok) {
        setCategories(res.data)
      }
    }
    void loadCategories()
    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    if (!categoryMenuOpen) return
    const handleClickOutside = (event: MouseEvent) => {
      if (
        categoryMenuRef.current &&
        !categoryMenuRef.current.contains(event.target as Node)
      ) {
        setCategoryMenuOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCategoryMenuOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [categoryMenuOpen])

  const isCustomer = authStatus === 'authenticated' && user?.role === 'Customer'
  const isStaffOrAdmin =
    authStatus === 'authenticated' && (user?.role === 'Admin' || user?.role === 'Staff')
  const isAdmin = authStatus === 'authenticated' && user?.role === 'Admin'

  const primaryLinks = [
    { label: 'Trang chủ', href: '#/' },
    { label: 'Mục lục sách', href: '#/books' },
    ...(isCustomer
      ? [{ label: 'Đơn hàng của tôi', href: '#/orders' }]
      : [{ label: 'Thể loại', href: '#categories' }]),
  ]

  const adminLinks = [
    ...(isAdmin ? [{ label: 'QL Danh mục', href: '#/admin/categories' }] : []),
    ...(isStaffOrAdmin
      ? [
          { label: 'QL Sách', href: '#/admin/books' },
          { label: 'QL Kho', href: '#/admin/inventory' },
          { label: 'QL Đơn hàng', href: '#/admin/orders' },
          { label: 'Phí vận chuyển', href: '#/admin/settings' },
        ]
      : []),
  ]

  const allMobileLinks = [...primaryLinks, ...adminLinks]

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
        window.location.hash = '#/'
      } else {
        setLogoutError(res.message)
      }
    } finally {
      setIsLoggingOut(false)
    }
  }

  const trackOrderHref = isCustomer
    ? '#/orders'
    : isStaffOrAdmin
      ? '#/admin/orders'
      : '#/login?redirect=%23%2Forders'

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-[#E5DDD2]">
      {/* Top Announcement Strip */}
      <div className="bg-[#FAF5EE] border-b border-[#EAE0D3]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4 text-xs">
          <p className="text-[#8E2A20] font-medium truncate">
            Giao hàng toàn quốc • Tồn kho cập nhật theo thời gian thực • Hỗ trợ COD &amp; VNPAY
          </p>
          <div className="hidden sm:flex items-center gap-5 shrink-0 text-[#4B5563]">
            <span>Hỗ trợ: 08:00 – 21:00</span>
            <a
              href={trackOrderHref}
              className="font-semibold text-[#1F2937] hover:text-[#B63A2E] transition-colors"
            >
              Theo dõi đơn hàng
            </a>
          </div>
        </div>
      </div>

      {/* Main Header Row: Logo, Search, Account & Cart */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-[72px] gap-4 lg:gap-8">
          {/* Brand Logo */}
          <a
            href="#/"
            className="inline-flex items-center gap-2.5 shrink-0 group rounded-none"
            aria-label="Trang chủ BOOKLY"
          >
            <span className="w-9 h-9 rounded-none bg-[#FAF5EE] border border-[#E5DDD2] flex items-center justify-center text-[#B63A2E] group-hover:bg-[#B63A2E] group-hover:border-[#B63A2E] group-hover:text-white transition-colors">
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
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
              </svg>
            </span>
            <span className="font-serif text-2xl font-bold tracking-tight text-[#1F2937]">
              Bookly
            </span>
          </a>

          {/* Center Search Bar */}
          <form
            onSubmit={handleSearchSubmit}
            className="hidden md:flex flex-1 max-w-xl items-center relative"
          >
            <svg
              className="w-4 h-4 text-[#6B7280] absolute left-3.5 pointer-events-none"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              id="header-search"
              name="search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên sách, tác giả, mã ISBN..."
              aria-label="Tìm kiếm sách"
              className="w-full pl-10 pr-24 py-2.5 text-sm bg-[#FAF9F7] text-[#1F2937] placeholder:text-[#6B7280] border border-[#DDD5CA] rounded-none focus:bg-white focus:border-[#B63A2E] transition-colors"
            />
            <button
              type="submit"
              className="absolute right-1 px-4 py-1.5 rounded-none bg-[#B63A2E] hover:bg-[#9E2E24] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Tìm kiếm
            </button>
          </form>

          {/* Right User & Cart Actions */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {authStatus === 'loading' ? (
              <div
                className="hidden sm:block h-9 w-28 rounded-none bg-[#F3F4F6] animate-pulse"
                aria-hidden="true"
              />
            ) : authStatus === 'authenticated' && user ? (
              <div className="hidden sm:inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1 rounded-none border border-[#DDD5CA] bg-[#FAF9F7]">
                <span className="w-6 h-6 rounded-none bg-[#FDF3F1] text-[#B63A2E] text-xs font-bold inline-flex items-center justify-center shrink-0">
                  {user.fullName.trim().charAt(0).toUpperCase() || 'U'}
                </span>
                <span className="text-xs font-semibold text-[#1F2937] max-w-[115px] truncate">
                  {user.fullName}
                </span>
                {user.role !== 'Customer' && (
                  <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-none bg-[#FDF3F1] text-[#B63A2E]">
                    {user.role}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="ml-1 px-2.5 py-1 rounded-none text-xs font-medium text-[#4B5563] hover:text-[#B63A2E] hover:bg-white transition-colors disabled:opacity-50 cursor-pointer"
                  title="Đăng xuất khỏi tài khoản"
                  aria-label="Đăng xuất"
                >
                  {isLoggingOut ? '...' : 'Thoát'}
                </button>
              </div>
            ) : (
              <a
                href="#/login"
                className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-none text-sm font-medium text-[#374151] hover:text-[#B63A2E] hover:bg-[#FDF3F1] transition-colors"
              >
                <svg
                  className="w-[18px] h-[18px]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span>Đăng nhập</span>
              </a>
            )}

            {/* Customer Orders Shortcut Icon on Desktop */}
            {isCustomer && (
              <a
                href="#/orders"
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-none text-sm font-medium text-[#374151] hover:text-[#B63A2E] hover:bg-[#FDF3F1] transition-colors"
              >
                <svg
                  className="w-[18px] h-[18px]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
                  <rect width="6" height="4" x="9" y="3" rx="1" />
                </svg>
                <span>Đơn hàng</span>
              </a>
            )}

            {/* Customer Cart Button */}
            {isCustomer && (
              <a
                href="#/cart"
                className="relative inline-flex items-center gap-2 px-3.5 py-2 rounded-none text-sm font-medium text-[#1F2937] hover:text-[#B63A2E] hover:bg-[#FDF3F1] transition-colors"
                aria-label={`Giỏ hàng${cartItemCount > 0 ? ` với ${cartItemCount} sản phẩm` : ' (trống)'}`}
              >
                <span className="relative inline-flex">
                  <svg
                    className="w-5 h-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="8" cy="21" r="1" />
                    <circle cx="19" cy="21" r="1" />
                    <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
                  </svg>
                  {cartItemCount > 0 && (
                    <span className="absolute -top-2 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-none bg-[#B63A2E] text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                      {cartItemCount > 99 ? '99+' : cartItemCount}
                    </span>
                  )}
                </span>
                <span className="hidden sm:inline">Giỏ hàng</span>
              </a>
            )}

            {/* Mobile Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-none border border-[#E5E7EB] text-[#374151] hover:border-[#B63A2E] hover:text-[#B63A2E] transition-colors cursor-pointer"
              aria-label={mobileMenuOpen ? 'Đóng menu' : 'Mở menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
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
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              ) : (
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
                  <line x1="4" x2="20" y1="6" y2="6" />
                  <line x1="4" x2="20" y1="12" y2="12" />
                  <line x1="4" x2="20" y1="18" y2="18" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Secondary Navigation Row (Desktop) */}
      <div className="hidden lg:block border-t border-[#EFEAE2] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center justify-between gap-6">
          <div className="flex items-center gap-7">
            {/* Category Dropdown Pill */}
            <div ref={categoryMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setCategoryMenuOpen((prev) => !prev)}
                aria-expanded={categoryMenuOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-2.5 px-4 py-2 rounded-none bg-[#B63A2E] hover:bg-[#9E2E24] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="4" x2="20" y1="6" y2="6" />
                  <line x1="4" x2="20" y1="12" y2="12" />
                  <line x1="4" x2="20" y1="18" y2="18" />
                </svg>
                <span>Danh mục sách</span>
                <svg
                  className={`w-4 h-4 transition-transform ${categoryMenuOpen ? 'rotate-180' : ''}`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              {categoryMenuOpen && (
                <div
                  role="menu"
                  className="absolute left-0 mt-1 w-64 rounded-none bg-white border border-[#D8CFC3] py-1.5 z-50"
                >
                  <a
                    href="#/books"
                    role="menuitem"
                    onClick={() => setCategoryMenuOpen(false)}
                    className="flex items-center justify-between px-4 py-2.5 text-sm font-semibold text-[#B63A2E] hover:bg-[#FDF3F1] transition-colors"
                  >
                    <span>Tất cả đầu sách</span>
                    <span aria-hidden="true">&rarr;</span>
                  </a>
                  {categories.length > 0 && (
                    <div className="my-1 border-t border-[#F3F4F6]" />
                  )}
                  <div className="max-h-72 overflow-y-auto">
                    {categories.map((cat) => (
                      <a
                        key={cat.id}
                        href={`#/books?category=${encodeURIComponent(cat.slug)}`}
                        role="menuitem"
                        onClick={() => setCategoryMenuOpen(false)}
                        className="block px-4 py-2 text-sm text-[#374151] hover:bg-[#FDF3F1] hover:text-[#B63A2E] transition-colors"
                      >
                        {cat.name}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Storefront Links */}
            <nav className="flex items-center gap-6" aria-label="Menu chính">
              {primaryLinks.map((link) => {
                const active = isRouteActive(currentHash, link.href)
                return (
                  <a
                    key={link.label}
                    href={link.href}
                    className={`text-sm font-medium transition-colors ${
                      active
                        ? 'text-[#B63A2E] font-semibold'
                        : 'text-[#374151] hover:text-[#B63A2E]'
                    }`}
                  >
                    {link.label}
                  </a>
                )
              })}
            </nav>
          </div>

          {/* Admin/Staff Navigation Links */}
          {adminLinks.length > 0 && (
            <nav
              className="flex items-center gap-4 pl-5 border-l border-[#E5E7EB]"
              aria-label="Menu quản trị"
            >
              {adminLinks.map((link) => {
                const active = isRouteActive(currentHash, link.href)
                return (
                  <a
                    key={link.label}
                    href={link.href}
                    className={`text-xs font-semibold px-2.5 py-1 rounded-none transition-colors ${
                      active
                        ? 'bg-[#FDF3F1] text-[#B63A2E]'
                        : 'text-[#4B5563] hover:text-[#B63A2E] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    {link.label}
                  </a>
                )
              })}
            </nav>
          )}
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#E5E7EB] bg-white px-4 py-5 space-y-5">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <input
              id="mobile-header-search"
              name="mobileSearch"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm sách, tác giả, ISBN..."
              aria-label="Tìm kiếm sách trên di động"
              className="flex-1 px-4 py-2.5 text-sm bg-[#F9FAFB] text-[#1F2937] placeholder:text-[#9CA3AF] border border-[#E5E7EB] rounded-none focus:bg-white focus:outline-hidden focus:border-[#B63A2E]"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-none bg-[#B63A2E] hover:bg-[#9E2E24] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Tìm
            </button>
          </form>

          <nav className="space-y-1" aria-label="Menu di động">
            {allMobileLinks.map((link) => {
              const active = isRouteActive(currentHash, link.href)
              return (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`block px-3.5 py-2.5 rounded-none text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#FDF3F1] text-[#B63A2E] font-semibold'
                      : 'text-[#374151] hover:bg-[#F9FAFB] hover:text-[#B63A2E]'
                  }`}
                >
                  {link.label}
                </a>
              )
            })}
          </nav>

          <div className="pt-3 border-t border-[#F3F4F6]">
            {authStatus === 'loading' ? (
              <div className="h-10 w-full rounded-none bg-[#F3F4F6] animate-pulse" aria-hidden="true" />
            ) : authStatus === 'authenticated' && user ? (
              <div className="rounded-none border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1F2937] truncate">{user.fullName}</p>
                    <p className="text-xs text-[#6B7280] truncate">{user.email}</p>
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-none bg-[#FDF3F1] text-[#B63A2E] shrink-0">
                    {user.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="w-full py-2.5 rounded-none border border-[#E5E7EB] bg-white hover:border-[#B63A2E] hover:text-[#B63A2E] text-sm font-medium text-[#374151] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isLoggingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}
                </button>
              </div>
            ) : (
              <a
                href="#/login"
                onClick={() => setMobileMenuOpen(false)}
                className="block w-full py-2.5 text-center rounded-none bg-[#B63A2E] hover:bg-[#9E2E24] text-white text-sm font-semibold transition-colors"
              >
                Đăng nhập
              </a>
            )}
          </div>
        </div>
      )}

      {/* Logout Error Banner */}
      {logoutError && (
        <div role="alert" className="bg-[#B63A2E] text-white px-4 py-2 text-xs font-medium">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <span>{logoutError}</span>
            <button
              type="button"
              onClick={() => setLogoutError(null)}
              className="font-bold px-1.5 hover:opacity-80 cursor-pointer"
              aria-label="Đóng thông báo"
            >
              &times;
            </button>
          </div>
        </div>
      )}
    </header>
  )
}
