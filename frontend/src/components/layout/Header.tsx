import { useState } from 'react'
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
    { label: 'Khám phá', href: '#discover' },
    { label: 'Sách', href: '#books' },
    { label: 'Thể loại', href: '#categories' },
    ...(authStatus === 'authenticated' && user?.role === 'Admin'
      ? [{ label: 'Quản trị danh mục', href: '#/admin/categories' }]
      : []),
    ...(authStatus === 'authenticated' && (user?.role === 'Admin' || user?.role === 'Staff')
      ? [
          { label: 'Quản trị sách', href: '#/admin/books' },
          { label: 'Quản trị kho', href: '#/admin/inventory' },
        ]
      : []),
  ]

  const handleMobileNavClick = () => {
    setMobileMenuOpen(false)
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

  return (
    <header className="sticky top-0 z-50 bg-[#FFF8EF] border-b border-[#E8DFC9]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20 gap-3 md:gap-6">
          {/* KHU VỰC 1 (TRÁI): LOGO BOOKLY */}
          <div className="flex items-center">
            <a
              href="#discover"
              className="flex items-center gap-2.5 group focus:outline-hidden focus:ring-2 focus:ring-[#3457E5]/40 rounded-lg p-1 transition-transform"
              aria-label="Trang chủ BOOKLY"
            >
              {/* Biểu tượng sách editorial viền nét với bookmark Coral */}
              <div className="w-9 h-9 rounded-lg border-2 border-[#3457E5] bg-white flex items-center justify-center text-[#3457E5] shadow-xs group-hover:-rotate-3 transition-transform duration-200">
                <svg
                  className="w-5 h-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#3457E5"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" />
                  <path d="M6 2v20" />
                  <path d="M12 2v7l2.5-2 2.5 2V2" fill="#F4775B" stroke="#F4775B" strokeWidth="1.2" />
                </svg>
              </div>

              {/* Typography Logo */}
              <div className="flex items-baseline tracking-tight">
                <span className="text-2xl font-black text-[#3457E5] tracking-tighter">
                  BOOKLY
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#F4775B] ml-1 mb-1" aria-hidden="true" />
              </div>
            </a>
          </div>

          {/* KHU VỰC 2 (GIỮA): ĐIỀU HƯỚNG */}
          <nav
            className="hidden md:flex items-center gap-8 lg:gap-10"
            aria-label="Menu chính"
          >
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="relative py-1 text-sm font-semibold tracking-wide text-[#25272B] hover:text-[#3457E5] transition-colors after:content-[''] after:absolute after:bottom-0 after:left-0 after:w-0 after:h-[2px] after:bg-[#3457E5] hover:after:w-full after:transition-all after:duration-200"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* KHU VỰC 3 (PHẢI): TÌM KIẾM, TÀI KHOẢN & GIỎ HÀNG */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Ô tìm kiếm Desktop */}
            <div className="hidden md:block">
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#25272B]/50">
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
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
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm sách, tác giả..."
                  className="w-44 lg:w-56 pl-9 pr-3.5 py-1.5 text-xs lg:text-sm bg-white/80 hover:bg-white focus:bg-white text-[#25272B] placeholder:text-[#25272B]/45 rounded-full border border-[#E8DFC9] focus:outline-hidden focus:border-[#3457E5] focus:ring-2 focus:ring-[#3457E5]/15 transition-all"
                  aria-label="Tìm kiếm sách"
                />
              </div>
            </div>

            {/* Nút kích hoạt tìm kiếm Mobile */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 text-[#25272B] hover:text-[#3457E5] rounded-lg transition-colors focus:outline-hidden focus:ring-2 focus:ring-[#3457E5]/40"
              aria-label="Mở tìm kiếm"
            >
              <svg
                className="w-5 h-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </button>

            {/* Auth navigation: Desktop */}
            {authStatus === 'loading' ? (
              <div
                className="hidden sm:inline-flex items-center h-8 w-24 bg-[#E8DFC9]/40 rounded-full animate-pulse"
                aria-hidden="true"
              />
            ) : authStatus === 'authenticated' && user ? (
              <div className="hidden sm:inline-flex items-center gap-1.5 sm:gap-2">
                {/* User Pill */}
                <div className="inline-flex items-center gap-2 pl-1 pr-3 py-1 rounded-full bg-white/90 border border-[#E8DFC9] shadow-2xs">
                  {/* Initial Avatar */}
                  <div
                    className="w-7 h-7 rounded-full bg-[#3457E5] text-white flex items-center justify-center text-xs font-bold shadow-2xs shrink-0"
                    aria-hidden="true"
                  >
                    {user.fullName ? user.fullName.trim()[0].toUpperCase() : 'U'}
                  </div>

                  {/* Name */}
                  <span className="text-xs lg:text-sm font-bold text-[#25272B] max-w-[110px] lg:max-w-[140px] truncate">
                    {user.fullName}
                  </span>

                  {/* Role Badge */}
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border tracking-tight shrink-0 ${
                      user.role === 'Admin'
                        ? 'bg-[#7C3AED]/10 text-[#7C3AED] border-[#7C3AED]/20'
                        : user.role === 'Staff'
                          ? 'bg-[#0D9488]/10 text-[#0D9488] border-[#0D9488]/20'
                          : 'bg-[#F4775B]/10 text-[#C0421F] border-[#F4775B]/20'
                    }`}
                  >
                    {user.role}
                  </span>
                </div>

                {/* Logout Button */}
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs lg:text-sm font-semibold text-[#25272B]/75 hover:text-[#C0421F] hover:bg-[#F4775B]/10 rounded-full border border-transparent hover:border-[#F4775B]/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  title="Đăng xuất khỏi tài khoản"
                  aria-label="Đăng xuất"
                >
                  {isLoggingOut ? (
                    <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                      <path d="M12 2a10 10 0 0 1 10 10" />
                    </svg>
                  ) : (
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <polyline points="16 17 21 12 16 7" />
                      <line x1="21" y1="12" x2="9" y2="12" />
                    </svg>
                  )}
                  <span>{isLoggingOut ? 'Đang thoát...' : 'Đăng xuất'}</span>
                </button>
              </div>
            ) : (
              <a
                href="#/login"
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs lg:text-sm font-semibold text-[#25272B] hover:text-[#3457E5] hover:bg-[#3457E5]/8 rounded-full border border-transparent hover:border-[#E8DFC9] transition-all"
              >
                <svg
                  className="w-4 h-4 text-[#25272B]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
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

            {/* Nút Giỏ hàng kèm Badge số lượng (chỉ hiển thị cho Customer đã đăng nhập) */}
            {authStatus === 'authenticated' && user?.role === 'Customer' && (
              <a
                href="#/cart"
                className="relative p-2 text-[#25272B] hover:text-[#3457E5] rounded-full hover:bg-white/80 transition-colors focus:outline-hidden focus:ring-2 focus:ring-[#3457E5]/40"
                aria-label={`Giỏ hàng${cartItemCount > 0 ? ` với ${cartItemCount} sản phẩm` : ' (trống)'}`}
              >
                <svg
                  className="w-6 h-6"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-2Z" />
                  <path d="M3 6h18" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
                {cartItemCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-[#F4775B] text-white text-[11px] font-bold w-5 h-5 rounded-full flex items-center justify-center shadow-xs">
                    {cartItemCount}
                  </span>
                )}
              </a>
            )}

            {/* Nút mở menu Mobile */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 text-[#25272B] hover:text-[#3457E5] rounded-lg transition-colors focus:outline-hidden focus:ring-2 focus:ring-[#3457E5]/40"
              aria-label={mobileMenuOpen ? 'Đóng menu' : 'Mở menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <svg
                  className="w-6 h-6"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              ) : (
                <svg
                  className="w-6 h-6"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="4" y1="12" x2="20" y2="12" />
                  <line x1="4" y1="6" x2="20" y2="6" />
                  <line x1="4" y1="18" x2="20" y2="18" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* MENU DI ĐỘNG (DRAWER) */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E8DFC9] py-4 pb-6 space-y-4">
            {/* Ô tìm kiếm di động */}
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#25272B]/50">
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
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
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm kiếm sách, tác giả..."
                className="w-full pl-9 pr-4 py-2.5 text-sm bg-white text-[#25272B] placeholder:text-[#25272B]/45 rounded-xl border border-[#E8DFC9] focus:outline-hidden focus:border-[#3457E5] focus:ring-2 focus:ring-[#3457E5]/15"
                aria-label="Tìm kiếm sách trên di động"
              />
            </div>

            {/* Danh sách liên kết điều hướng */}
            <nav className="flex flex-col gap-1" aria-label="Menu di động">
              {navLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={handleMobileNavClick}
                  className="min-h-[44px] flex items-center px-3.5 py-2.5 rounded-xl text-base font-medium text-[#25272B] hover:text-[#3457E5] hover:bg-white/60 transition-colors"
                >
                  {link.label}
                </a>
              ))}
            </nav>

            {/* Auth section (mobile) */}
            <div className="pt-2 border-t border-[#E8DFC9]">
              {authStatus === 'loading' ? (
                <div
                  className="min-h-[44px] w-full bg-[#E8DFC9]/40 rounded-xl animate-pulse"
                  aria-hidden="true"
                />
              ) : authStatus === 'authenticated' && user ? (
                <div className="flex flex-col gap-2 p-3 bg-white/90 rounded-2xl border border-[#E8DFC9]">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-full bg-[#3457E5] text-white flex items-center justify-center text-sm font-bold shadow-2xs shrink-0"
                      aria-hidden="true"
                    >
                      {user.fullName ? user.fullName.trim()[0].toUpperCase() : 'U'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-[#25272B] truncate">{user.fullName}</p>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border tracking-tight shrink-0 ${
                            user.role === 'Admin'
                              ? 'bg-[#7C3AED]/10 text-[#7C3AED] border-[#7C3AED]/20'
                              : user.role === 'Staff'
                                ? 'bg-[#0D9488]/10 text-[#0D9488] border-[#0D9488]/20'
                                : 'bg-[#F4775B]/10 text-[#C0421F] border-[#F4775B]/20'
                          }`}
                        >
                          {user.role}
                        </span>
                      </div>
                      <p className="text-xs text-[#25272B]/60 truncate">{user.email}</p>
                    </div>
                  </div>

                  {/* Mobile Logout Button */}
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="mt-1 min-h-[40px] w-full flex items-center justify-center gap-2 py-2 rounded-xl border border-[#E8DFC9] bg-[#FFF8EF] text-[#C0421F] hover:bg-[#F4775B]/10 font-bold text-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isLoggingOut ? (
                      <span className="flex items-center gap-1.5">
                        <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                          <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                          <path d="M12 2a10 10 0 0 1 10 10" />
                        </svg>
                        <span>Đang đăng xuất...</span>
                      </span>
                    ) : (
                      <>
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                          <polyline points="16 17 21 12 16 7" />
                          <line x1="21" y1="12" x2="9" y2="12" />
                        </svg>
                        <span>Đăng xuất</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <a
                  href="#/login"
                  onClick={handleMobileNavClick}
                  className="min-h-[44px] w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-[#3457E5] bg-[#3457E5] text-white font-bold text-sm transition-colors hover:bg-[#2844BC]"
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
                    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  <span>Đăng nhập</span>
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Thông báo lỗi khi đăng xuất thất bại */}
      {logoutError && (
        <div
          role="alert"
          className="bg-[#F4775B]/15 border-t border-[#F4775B]/30 px-4 py-2.5 text-xs text-[#C0421F] font-semibold flex items-center justify-between animate-fade-in"
        >
          <div className="flex items-center gap-2 max-w-7xl mx-auto w-full">
            <svg className="w-4 h-4 shrink-0 text-[#C0421F]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span className="flex-1">{logoutError}</span>
            <button
              type="button"
              onClick={() => setLogoutError(null)}
              className="text-[#C0421F] hover:text-[#25272B] font-bold text-sm px-1.5 py-0.5 rounded cursor-pointer transition-colors"
              aria-label="Đóng thông báo"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </header>
  )
}
