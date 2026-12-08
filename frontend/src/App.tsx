import { useState, useEffect } from 'react'
import { Header } from './components/layout/Header'
import { Footer } from './components/layout/Footer'
import { Home } from './pages/Home'
import { BooksPage } from './pages/Books'
import { BookDetailPage } from './pages/BookDetail'
import { CartPage } from './pages/Cart'
import { CartProvider } from './context/CartContext'
import { AuthProvider } from './context/AuthContext'
import { LoginPage } from './pages/Login'
import { RegisterPage } from './pages/Register'
import { AdminCategoriesPage } from './pages/AdminCategories'
import { AdminBooksPage } from './pages/AdminBooks'
import { AdminInventoryPage } from './pages/AdminInventory'

type AppRoute =
  | { name: 'home' }
  | { name: 'books'; categorySlug?: string; searchQuery?: string }
  | { name: 'book-detail'; bookId: string }
  | { name: 'cart' }
  | { name: 'login' }
  | { name: 'register' }
  | { name: 'admin-categories' }
  | { name: 'admin-books' }
  | { name: 'admin-inventory' }

function parseHashRoute(hashString: string): AppRoute {
  const hash = hashString.trim()

  if (hash === '#admin/categories' || hash === '#/admin/categories') {
    return { name: 'admin-categories' }
  }

  if (hash === '#admin/books' || hash === '#/admin/books') {
    return { name: 'admin-books' }
  }

  if (hash === '#admin/inventory' || hash === '#/admin/inventory') {
    return { name: 'admin-inventory' }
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
      return { name: 'books', categorySlug: category, searchQuery: search }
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
    parseHashRoute(window.location.hash)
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

  const isAuthRoute = currentRoute.name === 'login' || currentRoute.name === 'register'

  return (
    <AuthProvider>
      <CartProvider>
        <div
          className={`min-h-screen flex flex-col font-sans antialiased ${
            isAuthRoute
              ? 'bg-[#FAF9F6] text-[#1A1A1A] selection:bg-[#1F4E3D]/15 selection:text-[#1A1A1A]'
              : 'bg-[#F8F8F5] text-[#111111] selection:bg-[#111111] selection:text-[#F8F8F5]'
          }`}
        >
          {!isAuthRoute && <Header />}

          {currentRoute.name === 'book-detail' ? (
            <BookDetailPage bookId={currentRoute.bookId} />
          ) : currentRoute.name === 'books' ? (
            <BooksPage
              initialCategorySlug={currentRoute.categorySlug}
              initialSearchQuery={currentRoute.searchQuery}
            />
          ) : currentRoute.name === 'cart' ? (
            <CartPage />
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
