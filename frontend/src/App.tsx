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
  | { name: 'books'; categorySlug?: string }
  | { name: 'book-detail'; bookId: string }
  | { name: 'cart' }
  | { name: 'login' }
  | { name: 'register' }
  | { name: 'admin-categories' }
  | { name: 'admin-books' }
  | { name: 'admin-inventory' }

function parseHashRoute(hashString: string): AppRoute {
  const hash = hashString.trim()

  // Match #admin/categories or #/admin/categories
  if (hash === '#admin/categories' || hash === '#/admin/categories') {
    return { name: 'admin-categories' }
  }

  // Match #admin/books or #/admin/books
  if (hash === '#admin/books' || hash === '#/admin/books') {
    return { name: 'admin-books' }
  }

  // Match #admin/inventory or #/admin/inventory
  if (hash === '#admin/inventory' || hash === '#/admin/inventory') {
    return { name: 'admin-inventory' }
  }

  // Match #/books/:id or #books/:id (where id is non-empty)
  const detailMatch = hash.match(/^#\/?books\/([^/?#]+)$/)
  if (detailMatch && detailMatch[1]) {
    return { name: 'book-detail', bookId: decodeURIComponent(detailMatch[1]) }
  }

  // Match #books, #/books, or #/books?category=...
  if (
    hash === '#books' ||
    hash === '#/books' ||
    hash.startsWith('#books?') ||
    hash.startsWith('#/books?')
  ) {
    const queryIndex = hash.indexOf('?')
    if (queryIndex !== -1) {
      const searchParams = new URLSearchParams(hash.slice(queryIndex + 1))
      const category = searchParams.get('category')?.trim()
      if (category) {
        return { name: 'books', categorySlug: category }
      }
    }
    return { name: 'books' }
  }

  // Match #cart or #/cart
  if (hash === '#cart' || hash === '#/cart') {
    return { name: 'cart' }
  }

  // Match #login, #/login, or #/login?redirect=...
  if (
    hash === '#login' ||
    hash === '#/login' ||
    hash.startsWith('#login?') ||
    hash.startsWith('#/login?')
  ) {
    return { name: 'login' }
  }

  // Match #register or #/register
  if (hash === '#register' || hash === '#/register') {
    return { name: 'register' }
  }

  // Default to home for #discover, #home, empty string, etc.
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

  return (
    <AuthProvider>
      <CartProvider>
        <div className="min-h-screen flex flex-col bg-[#FFF8EF] text-[#25272B] font-sans antialiased selection:bg-[#F5D66B]/60 selection:text-[#25272B]">
          {/* Top Header Navigation */}
          <Header />

          {/* Dynamic View Router */}
          {currentRoute.name === 'book-detail' ? (
            <BookDetailPage bookId={currentRoute.bookId} />
          ) : currentRoute.name === 'books' ? (
            <BooksPage initialCategorySlug={currentRoute.categorySlug} />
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

          {/* Bottom Footer */}
          <Footer />
        </div>
      </CartProvider>
    </AuthProvider>
  )
}

export default App
