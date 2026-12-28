import { Suspense, lazy, useEffect, useState } from 'react'
import { Header } from './components/layout/Header'
import { Footer } from './components/layout/Footer'
import type { AdminRouteName } from './components/layout/AdminLayout'
import { Home, ReadingPage } from './pages/Home'
import { BooksPage } from './pages/Books'
import { BookDetailPage } from './pages/BookDetail'
import { CartPage } from './pages/Cart'
import { CheckoutPage } from './pages/Checkout'
import { AccountPage } from './pages/Account'
import { OrderDetailPage } from './pages/OrderDetail'
import { CartProvider } from './context/CartContext'
import { FavoritesProvider } from './context/FavoritesContext'
import { FavoritesContent } from './pages/Account/FavoritesContent'
import { AuthProvider } from './context/AuthContext'
import { LoginPage } from './pages/Login'
import { RegisterPage } from './pages/Register'
import { ForgotPasswordPage } from './pages/ForgotPassword'

const AdminLayout = lazy(() =>
  import('./components/layout/AdminLayout').then((m) => ({
    default: m.AdminLayout,
  })),
)
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboard').then((m) => ({
    default: m.AdminDashboardPage,
  })),
)
const AdminCategoriesPage = lazy(() =>
  import('./pages/AdminCategories').then((m) => ({
    default: m.AdminCategoriesPage,
  })),
)
const AdminBooksPage = lazy(() =>
  import('./pages/AdminBooks').then((m) => ({ default: m.AdminBooksPage })),
)
const AdminInventoryPage = lazy(() =>
  import('./pages/AdminInventory').then((m) => ({
    default: m.AdminInventoryPage,
  })),
)
const AdminOrdersPage = lazy(() =>
  import('./pages/AdminOrders').then((m) => ({ default: m.AdminOrdersPage })),
)
const AdminSettingsPage = lazy(() =>
  import('./pages/AdminSettings').then((m) => ({
    default: m.AdminSettingsPage,
  })),
)
const AdminPromotionsPage = lazy(() =>
  import('./pages/AdminPromotions').then((m) => ({
    default: m.AdminPromotionsPage,
  })),
)
const AdminBannersPage = lazy(() =>
  import('./pages/AdminBanners').then((m) => ({ default: m.AdminBannersPage })),
)
const AdminUsersPage = lazy(() =>
  import('./pages/AdminUsers').then((m) => ({ default: m.AdminUsersPage })),
)

type AppRoute =
  | { name: 'home' }
  | { name: 'reading' }
  | { name: 'offers' }
  | { name: 'favorites' }
  | { name: 'account' }
  | { name: 'addresses' }
  | {
      name: 'books'
      categorySlug?: string
      searchQuery?: string
      view?: string
    }
  | { name: 'book-detail'; bookId: string }
  | { name: 'cart' }
  | { name: 'checkout' }
  | { name: 'orders' }
  | { name: 'order-detail'; orderId: string }
  | { name: 'login' }
  | { name: 'register' }
  | { name: 'forgot-password' }
  | { name: 'admin-dashboard' }
  | { name: 'admin-categories' }
  | { name: 'admin-books' }
  | { name: 'admin-inventory' }
  | { name: 'admin-orders' }
  | { name: 'admin-settings' }
  | { name: 'admin-promotions' }
  | { name: 'admin-banners' }
  | { name: 'admin-users' }

function parseHashRoute(hashString: string): AppRoute {
  const hash = hashString.trim()
  if (hash === '#/admin/promotions' || hash === '#admin/promotions')
    return { name: 'admin-promotions' }
  if (
    hash === '#admin' ||
    hash === '#/admin' ||
    hash === '#admin/dashboard' ||
    hash === '#/admin/dashboard'
  ) {
    return { name: 'admin-dashboard' }
  }
  if (hash === '#admin/banners' || hash === '#/admin/banners')
    return { name: 'admin-banners' }
  if (hash === '#admin/users' || hash === '#/admin/users')
    return { name: 'admin-users' }
  if (hash === '#/reading') return { name: 'reading' }
  if (hash === '#/offers') return { name: 'offers' }
  if (hash === '#/favorites') return { name: 'favorites' }
  if (hash === '#/account') return { name: 'account' }
  if (hash === '#/addresses') return { name: 'addresses' }

  if (hash === '#admin/categories' || hash === '#/admin/categories') {
    return { name: 'admin-categories' }
  }

  if (hash === '#admin/books' || hash === '#/admin/books') {
    return { name: 'admin-books' }
  }

  if (hash === '#admin/inventory' || hash === '#/admin/inventory') {
    return { name: 'admin-inventory' }
  }

  if (hash === '#admin/orders' || hash === '#/admin/orders') {
    return { name: 'admin-orders' }
  }

  if (hash === '#admin/settings' || hash === '#/admin/settings') {
    return { name: 'admin-settings' }
  }

  if (
    hash === '#checkout' ||
    hash === '#/checkout' ||
    hash.startsWith('#/checkout?') ||
    hash.startsWith('#checkout?')
  ) {
    return { name: 'checkout' }
  }

  const orderDetailMatch = hash.match(/^#\/?orders\/([^/?#]+)$/)
  if (orderDetailMatch && orderDetailMatch[1]) {
    return {
      name: 'order-detail',
      orderId: decodeURIComponent(orderDetailMatch[1]),
    }
  }

  if (hash === '#orders' || hash === '#/orders') {
    return { name: 'orders' }
  }

  const detailMatch = hash.match(/^#\/?books\/([^/?#]+)$/)
  if (detailMatch && detailMatch[1]) {
    return { name: 'book-detail', bookId: decodeURIComponent(detailMatch[1]) }
  }

  if (
    hash === '#books' ||
    hash === '#/books' ||
    hash.startsWith('#books?') ||
    hash.startsWith('#/books?')
  ) {
    const queryIndex = hash.indexOf('?')
    if (queryIndex !== -1) {
      const searchParams = new URLSearchParams(hash.slice(queryIndex + 1))
      const category = searchParams.get('category')?.trim() || undefined
      const search = searchParams.get('search')?.trim() || undefined
      return {
        name: 'books',
        categorySlug: category,
        searchQuery: search,
        view: searchParams.get('view') || undefined,
      }
    }
    return { name: 'books' }
  }

  if (hash === '#cart' || hash === '#/cart') {
    return { name: 'cart' }
  }

  if (
    hash === '#login' ||
    hash === '#/login' ||
    hash.startsWith('#login?') ||
    hash.startsWith('#/login?')
  ) {
    return { name: 'login' }
  }

  if (hash === '#register' || hash === '#/register') {
    return { name: 'register' }
  }

  if (hash === '#forgot-password' || hash === '#/forgot-password') {
    return { name: 'forgot-password' }
  }

  return { name: 'home' }
}

function AdminChunkFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF7F2] text-sm text-[#666666]">
      Đang tải khu vực quản trị...
    </div>
  )
}

function App() {
  const [currentRoute, setCurrentRoute] = useState<AppRoute>(() =>
    parseHashRoute(window.location.hash),
  )

  useEffect(() => {
    const handleHashChange = () => {
      const nextRoute = parseHashRoute(window.location.hash)
      setCurrentRoute(nextRoute)
      window.scrollTo({ top: 0, behavior: 'instant' })
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  const isAuthRoute =
    currentRoute.name === 'login' ||
    currentRoute.name === 'register' ||
    currentRoute.name === 'forgot-password'
  const isAdminRoute = currentRoute.name.startsWith('admin-')

  return (
    <AuthProvider>
      <CartProvider>
        <FavoritesProvider>
          <div
            className={`min-h-screen flex flex-col font-sans antialiased ${!isAuthRoute && !isAdminRoute ? 'bk-app' : ''} bg-[#FAF7F2] text-[#1E1E1E] selection:bg-[#F65D4E]/15 selection:text-[#1E1E1E]`}
          >
            {!isAuthRoute && !isAdminRoute && <Header />}

            {isAdminRoute ? (
              <Suspense fallback={<AdminChunkFallback />}>
                <AdminLayout activeRoute={currentRoute.name as AdminRouteName}>
                  {currentRoute.name === 'admin-dashboard' ? (
                    <AdminDashboardPage />
                  ) : currentRoute.name === 'admin-categories' ? (
                    <AdminCategoriesPage />
                  ) : currentRoute.name === 'admin-books' ? (
                    <AdminBooksPage />
                  ) : currentRoute.name === 'admin-inventory' ? (
                    <AdminInventoryPage />
                  ) : currentRoute.name === 'admin-orders' ? (
                    <AdminOrdersPage />
                  ) : currentRoute.name === 'admin-settings' ? (
                    <AdminSettingsPage />
                  ) : currentRoute.name === 'admin-promotions' ? (
                    <AdminPromotionsPage />
                  ) : currentRoute.name === 'admin-users' ? (
                    <AdminUsersPage />
                  ) : (
                    <AdminBannersPage />
                  )}
                </AdminLayout>
              </Suspense>
            ) : currentRoute.name === 'book-detail' ? (
              <BookDetailPage
                key={currentRoute.bookId}
                bookId={currentRoute.bookId}
              />
            ) : currentRoute.name === 'books' ? (
              <BooksPage
                key={JSON.stringify(currentRoute)}
                view={currentRoute.view}
                initialCategorySlug={currentRoute.categorySlug}
                initialSearchQuery={currentRoute.searchQuery}
              />
            ) : currentRoute.name === 'offers' ? (
              <Home offers />
            ) : currentRoute.name === 'reading' ? (
              <ReadingPage />
            ) : currentRoute.name === 'favorites' ? (
              <AccountPage key="favorites" section="favorites">
                <FavoritesContent />
              </AccountPage>
            ) : currentRoute.name === 'account' ? (
              <AccountPage key="profile" section="profile" />
            ) : currentRoute.name === 'addresses' ? (
              <AccountPage key="addresses" section="addresses" />
            ) : currentRoute.name === 'cart' ? (
              <CartPage />
            ) : currentRoute.name === 'checkout' ? (
              <CheckoutPage key={window.location.hash} />
            ) : currentRoute.name === 'orders' ? (
              <AccountPage key="orders" section="orders" />
            ) : currentRoute.name === 'order-detail' ? (
              <OrderDetailPage orderId={currentRoute.orderId} />
            ) : currentRoute.name === 'login' ? (
              <LoginPage />
            ) : currentRoute.name === 'register' ? (
              <RegisterPage />
            ) : currentRoute.name === 'forgot-password' ? (
              <ForgotPasswordPage />
            ) : (
              <Home />
            )}

            {!isAuthRoute && !isAdminRoute && <Footer />}
          </div>
        </FavoritesProvider>
      </CartProvider>
    </AuthProvider>
  )
}

export default App
