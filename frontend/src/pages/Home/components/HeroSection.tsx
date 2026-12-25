import { useEffect, useState } from 'react'
const slides = [
  {
    eyebrow: 'BIÊN TẬP VIÊN LỰA CHỌN',
    title: 'Top 10 Sách Hay\nNhất Để Bắt Đầu\nNăm Mới',
    image: '9c506e4fc79e3ba8.png',
  },
  {
    eyebrow: 'SÁCH NỔI BẬT 2026',
    title: 'Tìm Khám Phá\nCuốn Sách Yêu Thích\nTiếp Theo',
    image: 'd6addfb27393c8ec.png',
  },
  {
    eyebrow: 'BIÊN TẬP VIÊN LỰA CHỌN',
    title: 'Tuyển Tập Văn Học',
    image: 'e0f4651716c7d84f.png',
  },
]
export function HeroSection() {
  const [active, setActive] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setActive((a) => (a + 1) % slides.length), 4500)
    return () => clearInterval(t)
  }, [active])
  return (
    <section className="bk-wrap bk-hero-wrap" aria-label="Banner sách nổi bật">
      <div className="bk-hero">
        <div
          className="bk-hero-track"
          style={{ transform: 'translateX(-' + active * 100 + '%)' }}
        >
          {slides.map((s, i) => (
            <div
              key={s.title}
              className="bk-hero-slide"
              aria-hidden={i !== active}
            >
              <div className="bk-hero-copy">
                <span>{s.eyebrow}</span>
                <h1>{s.title}</h1>
                <p>
                  Tìm cuốn sách tiếp theo cho hành trình của bạn.
                  <br />
                  Tuyển chọn sách hay, khám phá danh mục.
                </p>
                <a
                  className="bk-primary"
                  href="#/books"
                  tabIndex={i === active ? 0 : -1}
                >
                  Mua ngay
                </a>
              </div>
              <img
                className="bk-hero-image"
                src={'/figma/' + s.image}
                alt="Bộ bìa sách nổi bật"
              />
            </div>
          ))}
        </div>
        <div className="bk-dots">
          {slides.map((_, i) => (
            <button
              aria-label={'Banner ' + (i + 1)}
              aria-pressed={i === active}
              key={i}
              onClick={() => setActive(i)}
              className={i === active ? 'selected' : ''}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
