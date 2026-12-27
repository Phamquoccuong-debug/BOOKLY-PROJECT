import { ActivePromotions } from './components/ActivePromotions'
import { useEffect, useState } from 'react'
import { HeroSection } from './components/HeroSection'
import { BookCard } from '../Books/components/BookCard'
import { getPublicBooks } from '../../services/bookService'
import { getActiveCategories } from '../../services/categoryService'
import type { BookListItem } from '../../types/book'
import type { CategoryResponse } from '../../types/category'
const categoryOrder = [
  'van-hoc',
  'kinh-te',
  'thieu-nhi',
  'ky-nang-song',
  'ngoai-ngu',
  'giao-khoa',
  'truyen-tranh',
  'sach-ngoai-van',
]
const blogTitles = [
  'Top 10 cuốn sách được đọc nhiều nhất',
  'Hoàng Tử Bé: Khám phá thế giới qua đôi mắt trẻ thơ',
  'Đọc 20 phút, thay đổi mỗi ngày',
  'Nhà giả kim và giấc mơ chưa kể',
  'Nguyễn Nhật Ánh và những mùa hè',
  'Một buổi chiều đọc sách cùng nhau',
]
const blogImages = [
  'reading-0.png',
  'reading-1.png',
  'reading-2.jpg',
  'reading-3.png',
  'reading-4.png',
  'reading-5.jpg',
]
export function ReadingPage() {
  const [tab, setTab] = useState('Tất cả'),
    [selected, setSelected] = useState('')
  const titles =
    tab === 'Tất cả'
      ? blogTitles
      : blogTitles.filter(
          (_, i) =>
            i % 4 ===
            ['Review sách', 'Gợi ý đọc', 'Tác giả', 'Sự kiện'].indexOf(tab),
        )
  return (
    <main className="bk-wrap bk-editorial">
      <div className="bk-breadcrumb">
        <a href="#/">Trang chủ</a> / Góc đọc sách
      </div>
      <h1>Góc đọc sách & review</h1>
      <div className="bk-tabs">
        {['Tất cả', 'Review sách', 'Gợi ý đọc', 'Tác giả', 'Sự kiện'].map(
          (x) => (
            <button
              className={x === tab ? 'active' : ''}
              key={x}
              onClick={() => setTab(x)}
            >
              {x}
            </button>
          ),
        )}
      </div>
      <div className="bk-feature-article">
        <img
          src="/figma/blog-feature.png"
          alt="Một mùa đông, một chồng sách hay"
        />
        <div>
          <p>BÀI VIẾT NỔI BẬT · 03/12/2026</p>
          <h2>Một mùa đông, một chồng sách hay</h2>
          <p>
            Từ những câu chuyện ấm áp đến những trang viết khiến ta phải nghĩ
            lại, hãy chọn một cuốn sách để đọc chậm trong những ngày cuối năm.
          </p>
          <button
            className="bk-primary"
            onClick={() => setSelected('Một mùa đông, một chồng sách hay')}
          >
            Đọc tiếp
          </button>
        </div>
      </div>
      <div className="bk-blog">
        {titles.map((x) => (
          <button className="bk-article" key={x} onClick={() => setSelected(x)}>
            <img src={'/figma/' + blogImages[blogTitles.indexOf(x)]} alt="" />
            <strong>{x}</strong>
            <p>Đọc tiếp →</p>
          </button>
        ))}
      </div>
      {selected && (
        <dialog open className="bk-footer-dialog">
          <h2>{selected}</h2>
          <p>
            Chọn một cuốn sách phù hợp sở thích, dành một khoảng thời gian yên
            tĩnh mỗi ngày để đọc và ghi lại những suy nghĩ của mình.
          </p>
          <a className="bk-primary" href="#/books">
            Khám phá sách
          </a>{' '}
          <button onClick={() => setSelected('')}>Đóng</button>
        </dialog>
      )}
    </main>
  )
}
export function Home({ offers = false }: { offers?: boolean }) {
  const [books, setBooks] = useState<BookListItem[]>([]),
    [best, setBest] = useState<BookListItem[]>([]),
    [cats, setCats] = useState<CategoryResponse[]>([]),
    [genre, setGenre] = useState('van-hoc'),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true)
  useEffect(() => {
    void Promise.all([
      getPublicBooks({ page: 1, pageSize: 50, sort: 'newest' }),
      getActiveCategories(),
      getPublicBooks({ page: 1, pageSize: 5, sort: 'best_selling' }),
    ]).then(([b, c, sold]) => {
      if (sold.ok) setBest(sold.data.items)
      if (b.ok) setBooks(b.data.items)
      else setError(b.message)
      if (c.ok)
        setCats(
          c.data
            .slice()
            .sort(
              (a, b) =>
                categoryOrder.indexOf(a.slug) - categoryOrder.indexOf(b.slug),
            ),
        )
      setLoading(false)
    })
  }, [])
  const flash = books.slice(0, 5)
  const grid = (items: BookListItem[]) =>
    loading ? (
      <p>Đang tải sách…</p>
    ) : error ? (
      <p role="alert">{error}</p>
    ) : items.length ? (
      <div className="bk-grid">
        {items.slice(0, 5).map((b) => (
          <BookCard book={b} key={b.id} />
        ))}
      </div>
    ) : (
      <div className="bk-panel">Chưa có sách trong danh mục.</div>
    )
  const section = (
    id: string,
    title: string,
    items: BookListItem[],
    href: string,
  ) => (
    <section className="bk-section bk-wrap" id={id}>
      <div className="bk-section-title">
        <h2>{title}</h2>
        <a href={href}>Xem tất cả →</a>
      </div>
      {grid(items)}
    </section>
  )
  const combo = (
    <section className="bk-wrap bk-section bk-banners">
      <a className="bk-combo-art" href="#/books">
        <div>
          <small>ĐỌC CÙNG NHAU, TIẾT KIỆM HƠN</small>
          <h2>
            Combo sách hay
            <br />
            Khám phá bộ sưu tập
          </h2>
          <p>Chọn bộ sách hợp gu, thêm nhiều cảm hứng.</p>
          <span className="bk-primary">Khám phá combo</span>
        </div>
      </a>
      <a className="bk-member-art" href="#/register">
        <div>
          <small>DÀNH RIÊNG CHO BẠN</small>
          <h2>
            Đặc quyền thành viên,
            <br />
            niềm vui mỗi trang sách.
          </h2>
          <p>Đăng ký để theo dõi các đơn hàng của bạn.</p>
          <span className="bk-primary">Đăng ký ngay</span>
        </div>
        <aside>
          {[0, 1, 2].map((i) => (
            <img key={i} src={'/figma/member-book-' + i + '.png'} alt="" />
          ))}
        </aside>
      </a>
    </section>
  )
  const sale = (
    <section className="bk-wrap" id="flash-sale">
      <div className="bk-flash">
        <h2>Sách đáng chú ý</h2>
        <a href="#/books">Xem tất cả →</a>
      </div>
      {grid(flash)}
    </section>
  )
  if (offers)
    return (
      <main className="bk-home bk-offers">
        <div className="bk-wrap">
          <div className="bk-breadcrumb">
            <a href="#/">Trang chủ</a> / Ưu đãi
          </div>
          <div className="bk-offer-banner">
            <div>
              <p>BooKory / THÁNG 12</p>
              <h1>Ưu đãi sách</h1>
              <p>Khám phá mã ưu đãi đang hoạt động trong hệ thống.</p>
            </div>
            <img src="/figma/offer-books.png" alt="Sách nổi bật" />
          </div>
          <ActivePromotions />
          <a className="bk-primary" href="#/books">
            Xem danh mục sách
          </a>
        </div>
        {sale}
        {combo}
      </main>
    )
  return (
    <main className="bk-home">
      <HeroSection />
      <section className="bk-wrap bk-section">
        <div className="bk-section-title">
          <h2>Bạn muốn đọc gì hôm nay?</h2>
          <span>Chọn một chủ đề, mở một thế giới.</span>
        </div>
        <div className="bk-category-grid">
          {cats.map((c) => (
            <a href={'#/books?category=' + c.slug} key={c.id}>
              <img
                src={
                  '/figma/category-' +
                  Math.max(0, categoryOrder.indexOf(c.slug)) +
                  '.svg'
                }
                alt=""
              />
              <strong>{c.name}</strong>
            </a>
          ))}
        </div>
      </section>
      {sale}
      {section('new-arrivals', 'Sách mới phát hành', books, '#/books?view=new')}
      {section('best-sellers', 'Sách bán chạy', best, '#/books?view=best')}
      <section className="bk-wrap bk-section">
        <div className="bk-section-title">
          <h2>Gợi ý theo thể loại</h2>
          <a href={'#/books?category=' + genre}>Xem tất cả →</a>
        </div>
        <div className="bk-tabs">
          {cats.slice(0, 4).map((c) => (
            <button
              className={genre === c.slug ? 'active' : ''}
              key={c.id}
              onClick={() => setGenre(c.slug)}
            >
              {c.name}
            </button>
          ))}
        </div>
        {grid(books.filter((b) => b.categorySlug === genre))}
      </section>
      {combo}
      <section id="reading-corner" className="bk-wrap bk-section">
        <div className="bk-section-title">
          <h2>Góc đọc sách & review</h2>
          <a href="#/reading">Xem tất cả →</a>
        </div>
        <div className="bk-blog">
          {blogTitles.slice(0, 3).map((x, i) => (
            <a key={x} href="#/reading">
              <img src={'/figma/' + blogImages[i]} alt="" />
              <strong>{x}</strong>
              <p>Đọc tiếp →</p>
            </a>
          ))}
        </div>
      </section>
      <section className="bk-wrap bk-service">
        {[
          ['Giao hàng nhanh', 'Giao tận tay, trọn niềm vui đọc.'],
          ['Hỗ trợ đổi trả', 'Đổi trả linh hoạt trong 7 ngày với sách lỗi.'],
          ['Thanh toán linh hoạt', 'Hỗ trợ thanh toán trực tuyến VNPAY và COD.'],
          ['Sách chính hãng', 'Nguồn sách uy tín từ nhà xuất bản.'],
        ].map(([x, y], i) => (
          <div key={x}>
            <img src={'/figma/service-' + i + '.svg'} alt="" />
            <b>{x}</b>
            <span>{y}</span>
          </div>
        ))}
      </section>
    </main>
  )
}
