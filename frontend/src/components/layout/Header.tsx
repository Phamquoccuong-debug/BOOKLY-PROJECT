import { useEffect, useState, type FormEvent } from 'react'
import { resolveMediaUrl } from '../../config/api'
import { useAuth } from '../../context/useAuth'
import { useCart } from '../../context/useCart'
import { getActiveCategories } from '../../services/categoryService'
import { getPublicBooks } from '../../services/bookService'
import type { CategoryResponse } from '../../types/category'
import type { BookListItem } from '../../types/book'
const a = '/figma/'
const order = [
  'van-hoc',
  'kinh-te',
  'thieu-nhi',
  'ky-nang-song',
  'ngoai-ngu',
  'giao-khoa',
  'truyen-tranh',
  'sach-ngoai-van',
]
export function Header() {
  const { user, status, logout } = useAuth(),
    { totalQuantity } = useCart()
  const [cats, setCats] = useState<CategoryResponse[]>([]),
    [open, setOpen] = useState(false),
    [term, setTerm] = useState(''),
    [hash, setHash] = useState(location.hash),
    [focus, setFocus] = useState(false),
    [suggest, setSuggest] = useState<BookListItem[]>([])
  useEffect(() => {
    void getActiveCategories().then((r) => {
      if (r.ok)
        setCats(
          r.data
            .slice()
            .sort((x, y) => order.indexOf(x.slug) - order.indexOf(y.slug)),
        )
    })
    const fn = () => {
      setHash(location.hash)
      setOpen(false)
      setFocus(false)
    }
    window.addEventListener('hashchange', fn)
    return () => window.removeEventListener('hashchange', fn)
  }, [])
  useEffect(() => {
    let live = true
    const timer = setTimeout(() => {
      if (term.trim().length >= 2)
        void getPublicBooks({ search: term.trim(), page: 1, pageSize: 5 }).then(
          (r) => {
            if (live) setSuggest(r.ok ? r.data.items : [])
          },
        )
      else setSuggest([])
    }, 250)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [term])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setFocus(false)
    location.hash =
      '#/books' +
      (term.trim() ? '?search=' + encodeURIComponent(term.trim()) : '')
  }
  const logged = status === 'authenticated',
    admin = logged && (user?.role === 'Admin' || user?.role === 'Staff')
  const [logoutError, setLogoutError] = useState(''),
    [loggingOut, setLoggingOut] = useState(false)
  const signOut = async () => {
    setLoggingOut(true)
    setLogoutError('')
    try {
      const r = await logout()
      if (r.success) location.hash = '#/'
      else setLogoutError(r.message)
    } finally {
      setLoggingOut(false)
    }
  }
  const orderHref = logged
    ? admin
      ? '#/admin/orders'
      : '#/orders'
    : '#/login?redirect=' + encodeURIComponent('#/orders')
  const links = [
    ['Trang chủ', '#/'],
    ['Sách mới', '#/books?view=new'],
    ['Bán chạy', '#/books?view=best'],
    ['Ưu đãi', '#/offers'],
    ['Góc đọc sách', '#/reading'],
  ]
  return (
    <header className="bk-head">
      <div className="bk-top">
        <div className="bk-wrap">
          <span>Giao hàng toàn quốc · Phí vận chuyển theo đơn</span>
          <div>
            <span>Hỗ trợ khách hàng</span>
            <a href={orderHref}>Theo dõi đơn hàng</a>
          </div>
        </div>
      </div>
      <div className="bk-wrap bk-main-head">
        <a className="bk-logo-slot" href="#/" aria-label="Bookory trang chủ">
          <img
            className="bk-logo"
            src={a + '7908822ae946fb87.svg'}
            alt="Bookory"
          />
        </a>
        <form
          onSubmit={submit}
          className="bk-search"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false)
          }}
        >
          <button type="submit" aria-label="Tìm kiếm">
            <img src={a + 'b71a2d8200f78453.svg'} alt="" />
          </button>
          <input
            placeholder="Tìm theo tên sách, tác giả..."
            value={term}
            onFocus={() => setFocus(true)}
            onChange={(e) => setTerm(e.target.value)}
            aria-label="Tìm sách"
          />
          {focus && term.trim().length >= 2 && suggest.length > 0 && (
            <div className="bk-search-suggest">
              {suggest.map((b) => (
                <a
                  key={b.id}
                  href={'#/books/' + b.id}
                  onClick={() => setFocus(false)}
                >
                  {b.coverImageUrl && (
                    <img src={resolveMediaUrl(b.coverImageUrl)} alt="" />
                  )}
                  <span>
                    {b.title}
                    <small>{b.authors.join(', ')}</small>
                  </span>
                </a>
              ))}
              <button type="submit">Xem tất cả kết quả</button>
            </div>
          )}
        </form>
        <div className="bk-head-actions">
          <a href="#/favorites">
            <img src={a + 'fe86d74b7d440d0e.svg'} alt="" />
            <span>Yêu thích</span>
          </a>
          <a href="#/cart" className="bk-cart-icon">
            <img src={a + '416b9178b5294921.svg'} alt="" />
            <span>Giỏ hàng</span>
            {totalQuantity > 0 && <b>{totalQuantity}</b>}
          </a>
          <a
            href={logged ? (admin ? '#/admin/books' : '#/account') : '#/login'}
          >
            <img src={a + 'bb705632e8d81697.svg'} alt="" />
            <span>{logged ? user?.fullName : 'Đăng nhập'}</span>
          </a>
          {logged && (
            <button
              className="bk-logout"
              type="button"
              onClick={() => void signOut()}
              disabled={loggingOut}
            >
              {loggingOut ? 'Đang đăng xuất' : 'Đăng xuất'}
            </button>
          )}
        </div>
      </div>
      <nav className="bk-wrap bk-nav">
        <div className="bk-cat-menu" onMouseLeave={() => setOpen(false)}>
          <button
            className="bk-primary"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
          >
            <img src={a + '23ded028f12e9a03.svg'} alt="" />
            Danh mục sách <img src={a + 'e22ef7dd806182b4.svg'} alt="" />
          </button>
          {open && (
            <div className="bk-menu">
              {cats.map((c) => (
                <a
                  key={c.id}
                  href={'#/books?category=' + encodeURIComponent(c.slug)}
                >
                  {c.name}
                </a>
              ))}
            </div>
          )}
        </div>
        {links.map(([label, href]) => (
          <a
            key={href}
            href={href}
            className={
              hash === href || (!hash && href === '#/') ? 'active' : ''
            }
          >
            {label}
          </a>
        ))}
        {admin && (
          <>
            <a className="bk-staff-link" href="#/admin/books">
              QL sách
            </a>
            {user?.role === 'Admin' && (
              <a className="bk-staff-link" href="#/admin/categories">
                Danh mục
              </a>
            )}
            <a className="bk-staff-link" href="#/admin/inventory">
              Kho
            </a>
            <a className="bk-staff-link" href="#/admin/orders">
              Đơn hàng
            </a>
            {user?.role === 'Admin' && (
              <a className="bk-staff-link" href="#/admin/promotions">
                Ưu đãi
              </a>
            )}
            {user?.role === 'Admin' && (
              <a className="bk-staff-link" href="#/admin/banners">
                Banner
              </a>
            )}
            <a className="bk-staff-link" href="#/admin/settings">
              Phí vận chuyển
            </a>
          </>
        )}
      </nav>
      {logoutError && (
        <p role="alert" className="bk-wrap bk-notice">
          {logoutError}
        </p>
      )}
    </header>
  )
}
