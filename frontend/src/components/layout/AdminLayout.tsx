import { useState, type ReactNode } from 'react'
import { useAuth } from '../../context/useAuth'

export type AdminRouteName =
  | 'admin-dashboard'
  | 'admin-books'
  | 'admin-categories'
  | 'admin-banners'
  | 'admin-inventory'
  | 'admin-orders'
  | 'admin-promotions'
  | 'admin-settings'
  | 'admin-users'

interface NavItem {
  route: AdminRouteName
  label: string
  href: string
  adminOnly?: boolean
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Tổng quan & Báo cáo',
    items: [
      {
        route: 'admin-dashboard',
        label: 'Tổng quan doanh thu',
        href: '#/admin/dashboard',
      },
    ],
  },
  {
    title: 'Sản phẩm & Nội dung',
    items: [
      { route: 'admin-books', label: 'Quản lý sách', href: '#/admin/books' },
      {
        route: 'admin-categories',
        label: 'Danh mục sách',
        href: '#/admin/categories',
        adminOnly: true,
      },
      {
        route: 'admin-banners',
        label: 'Banner trang chủ',
        href: '#/admin/banners',
        adminOnly: true,
      },
    ],
  },
  {
    title: 'Vận hành & Bán hàng',
    items: [
      {
        route: 'admin-inventory',
        label: 'Quản lý kho',
        href: '#/admin/inventory',
      },
      { route: 'admin-orders', label: 'Đơn hàng', href: '#/admin/orders' },
      {
        route: 'admin-promotions',
        label: 'Mã ưu đãi',
        href: '#/admin/promotions',
        adminOnly: true,
      },
      {
        route: 'admin-settings',
        label: 'Phí vận chuyển',
        href: '#/admin/settings',
      },
      {
        route: 'admin-users',
        label: 'Tài khoản & Phân quyền',
        href: '#/admin/users',
        adminOnly: true,
      },
    ],
  },
]

const ROUTE_LABELS: Record<AdminRouteName, string> = {
  'admin-dashboard': 'Tổng quan doanh thu',
  'admin-books': 'Quản lý sách',
  'admin-categories': 'Danh mục sách',
  'admin-banners': 'Banner trang chủ',
  'admin-inventory': 'Quản lý kho',
  'admin-orders': 'Quản lý đơn hàng',
  'admin-promotions': 'Mã ưu đãi',
  'admin-settings': 'Phí vận chuyển',
  'admin-users': 'Tài khoản & Phân quyền',
}

interface AdminLayoutProps {
  activeRoute: AdminRouteName
  children: ReactNode
}

export function AdminLayout({ activeRoute, children }: AdminLayoutProps) {
  const { user, status, logout } = useAuth()
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')

  const isAdmin = status === 'authenticated' && user?.role === 'Admin'
  const isStaff = status === 'authenticated' && user?.role === 'Staff'
  const isStaffOrAdmin = isAdmin || isStaff

  const handleSignOut = async () => {
    setLoggingOut(true)
    setLogoutError('')
    try {
      const r = await logout()
      if (r.success) window.location.assign('#/')
      else setLogoutError(r.message)
    } finally {
      setLoggingOut(false)
    }
  }

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.adminOnly || isAdmin),
  })).filter((group) => group.items.length > 0)

  const flatItems = visibleGroups.flatMap((g) => g.items)

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FAF7F2] text-[#1E1E1E]">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-[#E8E1D8] sticky top-0 h-screen">
        <div className="h-16 px-4 border-b border-[#E8E1D8] flex items-center justify-between gap-2">
          <a
            href="#/admin/dashboard"
            className="inline-flex items-center min-w-0 shrink"
          >
            <img
              src="/figma/7908822ae946fb87.svg"
              alt="BooKory"
              className="h-6 w-auto max-w-[132px] object-contain"
            />
          </a>
          <span className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-md bg-[#FFF0ED] border border-[#F65D4E]/30 text-[11px] font-semibold leading-none text-[#B83A2E]">
            Quản trị
          </span>
        </div>

        <nav
          aria-label="Điều hướng trang quản trị"
          className="flex-1 overflow-y-auto px-3 py-5 space-y-6"
        >
          {visibleGroups.map((group) => (
            <div key={group.title} className="space-y-1.5">
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#8C847A]">
                {group.title}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const active = item.route === activeRoute
                  return (
                    <a
                      key={item.route}
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                        active
                          ? 'bg-[#FFF0ED] text-[#B83A2E] font-semibold border border-[#F65D4E]/30'
                          : 'text-[#374151] hover:bg-[#FAF7F2] hover:text-[#1E1E1E] border border-transparent'
                      }`}
                    >
                      <span>{item.label}</span>
                      {active && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-[#F65D4E]"
                          aria-hidden="true"
                        />
                      )}
                    </a>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-[#E8E1D8] bg-[#FAF7F2]/60 space-y-3">
          {isStaffOrAdmin && user && (
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#1E1E1E] truncate">
                  {user.fullName}
                </p>
                <p className="text-[11px] text-[#666666] truncate">
                  {user.role === 'Admin' ? 'Quản trị viên' : 'Nhân viên'}
                </p>
              </div>
              <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#F6EDE0] text-[#B83A2E] text-[10px] font-bold uppercase">
                {user.role}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <a
              href="#/"
              className="px-3 py-2 rounded-lg border border-[#E8E1D8] bg-white hover:border-[#F65D4E] hover:text-[#B83A2E] text-xs font-semibold text-center text-[#1E1E1E] transition-colors"
            >
              Cửa hàng
            </a>
            {isStaffOrAdmin && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={loggingOut}
                className="px-3 py-2 rounded-lg border border-[#E8E1D8] bg-white hover:border-[#B83A2E] hover:text-[#B83A2E] text-xs font-semibold text-[#666666] disabled:opacity-50 cursor-pointer transition-colors"
              >
                {loggingOut ? 'Đang thoát...' : 'Đăng xuất'}
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (Mobile Nav + Desktop Breadcrumb) */}
        <header className="sticky top-0 z-30 bg-white border-b border-[#E8E1D8]">
          <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <a
                href="#/admin/dashboard"
                className="lg:hidden inline-flex items-center shrink-0"
              >
                <img
                  src="/figma/7908822ae946fb87.svg"
                  alt="BooKory"
                  className="h-7 w-auto object-contain"
                />
              </a>
              <div className="hidden sm:flex items-center gap-2 text-xs text-[#666666] truncate">
                <span className="font-semibold text-[#B83A2E]">
                  Cổng quản trị
                </span>
                <span>/</span>
                <span className="font-semibold text-[#1E1E1E] truncate">
                  {ROUTE_LABELS[activeRoute]}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <a
                href="#/"
                className="px-3.5 py-2 rounded-xl border border-[#E8E1D8] bg-[#FAF7F2] hover:border-[#F65D4E] hover:text-[#B83A2E] text-xs font-semibold text-[#1E1E1E] transition-colors"
              >
                ← Xem cửa hàng
              </a>
              {isStaffOrAdmin && (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={loggingOut}
                  className="lg:hidden px-3 py-2 rounded-xl border border-[#E8E1D8] bg-white text-xs font-semibold text-[#666666] cursor-pointer"
                >
                  Đăng xuất
                </button>
              )}
            </div>
          </div>

          {/* Mobile / Tablet Horizontal Nav */}
          <nav
            aria-label="Điều hướng quản trị di động"
            className="lg:hidden px-4 pb-3 flex items-center gap-2 overflow-x-auto"
          >
            {flatItems.map((item) => {
              const active = item.route === activeRoute
              return (
                <a
                  key={item.route}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-[#F65D4E] text-white border-[#F65D4E]'
                      : 'bg-[#FAF7F2] text-[#374151] border-[#E8E1D8]'
                  }`}
                >
                  {item.label}
                </a>
              )
            })}
          </nav>

          {logoutError && (
            <p
              role="alert"
              className="px-4 sm:px-6 lg:px-8 py-2 bg-[#FFF0ED] border-t border-[#F65D4E]/30 text-xs font-medium text-[#B83A2E]"
            >
              {logoutError}
            </p>
          )}
        </header>

        {/* Page Body */}
        <div className="flex-1 flex flex-col">{children}</div>
      </div>
    </div>
  )
}
