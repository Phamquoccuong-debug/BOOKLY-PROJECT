import { useState, useEffect } from 'react'
import { Header } from './components/layout/Header'
import { Footer } from './components/layout/Footer'
import { Home, ReadingPage } from './pages/Home'
import { BooksPage } from './pages/Books'
import { BookDetailPage } from './pages/BookDetail'
import { CartPage } from './pages/Cart'
import { CheckoutPage } from './pages/Checkout'
import { MyOrdersPage } from './pages/Orders'
import { OrderDetailPage } from './pages/OrderDetail'
import { CartProvider } from './context/CartContext'
import { AuthProvider } from './context/AuthContext'
import { LoginPage } from './pages/Login'
import { RegisterPage } from './pages/Register'
import { AdminCategoriesPage } from './pages/AdminCategories'
import { AdminBooksPage } from './pages/AdminBooks'
import { AdminInventoryPage } from './pages/AdminInventory'
import { AdminOrdersPage } from './pages/AdminOrders'
import { AdminSettingsPage } from './pages/AdminSettings'

type AppRoute =
  | { name: 'home' }
  | { name: 'reading' }
  | { name: 'offers' }
  | { name: 'favorites' }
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
  | { name: 'admin-categories' }
  | { name: 'admin-books' }
  | { name: 'admin-inventory' }
  | { name: 'admin-orders' }
  | { name: 'admin-settings' }

function parseHashRoute(hashString: string): AppRoute {
  const hash = hashString.trim()
  if (hash === '#/reading') return { name: 'reading' }
  if (hash === '#/offers') return { name: 'offers' }
  if (hash === '#/favorites') return { name: 'favorites' }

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

  if (hash === '#checkout' || hash === '#/checkout') {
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

  return { name: 'home' }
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
    currentRoute.name === 'login' || currentRoute.name === 'register'

  return (
    <AuthProvider>
      <CartProvider>
        <div
          className={`min-h-screen flex flex-col font-sans antialiased ${!isAuthRoute && !currentRoute.name.startsWith('admin') ? 'bk-app' : ''} ${
            isAuthRoute
              ? 'bg-[#FAF9F6] text-[#1A1A1A] selection:bg-[#1F4E3D]/15 selection:text-[#1A1A1A]'
              : 'bg-white text-[#1F2937] selection:bg-[#B63A2E]/15 selection:text-[#1F2937]'
          }`}
        >
          {!isAuthRoute && <Header />}

          {currentRoute.name === 'book-detail' ? (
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
            <main className="bk-wrap bk-section">
              <h1>Sách yêu thích</h1>
              <div className="bk-panel">
                <p>
                  Chức năng lưu và đồng bộ sách yêu thích chưa được backend hỗ
                  trợ.
                </p>
                <a href="#/books" className="bk-primary">
                  Khám phá sách
                </a>
              </div>
            </main>
          ) : currentRoute.name === 'cart' ? (
            <CartPage />
          ) : currentRoute.name === 'checkout' ? (
            <CheckoutPage />
          ) : currentRoute.name === 'orders' ? (
            <MyOrdersPage />
          ) : currentRoute.name === 'order-detail' ? (
            <OrderDetailPage orderId={currentRoute.orderId} />
          ) : currentRoute.name === 'login' ? (
            <LoginPage />
          ) : currentRoute.name === 'register' ? (
            <RegisterPage />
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
          ) : (
            <Home />
          )}

          {!isAuthRoute && <Footer />}
        </div>
      </CartProvider>
    </AuthProvider>
  )
}

export default App
