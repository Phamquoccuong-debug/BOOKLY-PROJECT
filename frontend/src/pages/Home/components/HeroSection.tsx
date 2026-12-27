import { useEffect, useState } from 'react'
import { resolveMediaUrl } from '../../../config/api'
import { getPublicBanners } from '../../../services/bannerService'

interface HeroSlide {
  id: string
  eyebrow: string
  title: string
  subtitle: string
  image: string
  ctaLabel: string
  ctaLink: string
}

const DEFAULT_SLIDES: HeroSlide[] = [
  {
    id: 'default-1',
    eyebrow: 'BIÊN TẬP VIÊN LỰA CHỌN',
    title: 'Top 10 Sách Hay\nNhất Để Bắt Đầu\nNăm Mới',
    subtitle:
      'Tìm cuốn sách tiếp theo cho hành trình của bạn.\nTuyển chọn sách hay, khám phá danh mục.',
    image: '/figma/9c506e4fc79e3ba8.png',
    ctaLabel: 'Mua ngay',
    ctaLink: '#/books',
  },
  {
    id: 'default-2',
    eyebrow: 'SÁCH NỔI BẬT 2026',
    title: 'Tìm Khám Phá\nCuốn Sách Yêu Thích\nTiếp Theo',
    subtitle:
      'Tìm cuốn sách tiếp theo cho hành trình của bạn.\nTuyển chọn sách hay, khám phá danh mục.',
    image: '/figma/d6addfb27393c8ec.png',
    ctaLabel: 'Mua ngay',
    ctaLink: '#/books',
  },
  {
    id: 'default-3',
    eyebrow: 'BIÊN TẬP VIÊN LỰA CHỌN',
    title: 'Tuyển Tập Văn Học',
    subtitle:
      'Tìm cuốn sách tiếp theo cho hành trình của bạn.\nTuyển chọn sách hay, khám phá danh mục.',
    image: '/figma/e0f4651716c7d84f.png',
    ctaLabel: 'Mua ngay',
    ctaLink: '#/books',
  },
]

export function HeroSection() {
  const [slides, setSlides] = useState<HeroSlide[]>(DEFAULT_SLIDES)
  const [active, setActive] = useState(0)

  useEffect(() => {
    let mounted = true
    void getPublicBanners()
      .then((banners) => {
        if (!mounted || banners.length === 0) return
        setSlides(
          banners.map((b) => ({
            id: `banner-${b.id}`,
            eyebrow: b.eyebrow || 'SÁCH NỔI BẬT',
            title: b.title,
            subtitle:
              b.subtitle ||
              'Tìm cuốn sách tiếp theo cho hành trình của bạn.\nTuyển chọn sách hay, khám phá danh mục.',
            image: resolveMediaUrl(b.imageUrl),
            ctaLabel: b.ctaLabel || 'Mua ngay',
            ctaLink: b.ctaLink || '#/books',
          })),
        )
        setActive(0)
      })
      .catch(() => {
        // Keep DEFAULT_SLIDES seamlessly if banners API is unavailable
      })
    return () => {
      mounted = false
    }
  }, [])

  const safeActive = slides.length > 0 ? active % slides.length : 0

  useEffect(() => {
    if (slides.length <= 1) return
    const t = setInterval(
      () => setActive((a) => (a + 1) % slides.length),
      4500,
    )
    return () => clearInterval(t)
  }, [slides.length, safeActive])

  return (
    <section className="bk-wrap bk-hero-wrap" aria-label="Banner sách nổi bật">
      <div className="bk-hero">
        <div
          className="bk-hero-track"
          style={{ transform: 'translateX(-' + safeActive * 100 + '%)' }}
        >
          {slides.map((s, i) => (
            <div
              key={s.id}
              className="bk-hero-slide"
              aria-hidden={i !== safeActive}
            >
              <div className="bk-hero-copy">
                <span>{s.eyebrow}</span>
                <h1>{s.title}</h1>
                <p style={{ whiteSpace: 'pre-line' }}>{s.subtitle}</p>
                <a
                  className="bk-primary"
                  href={s.ctaLink}
                  tabIndex={i === safeActive ? 0 : -1}
                >
                  {s.ctaLabel}
                </a>
              </div>
              <img
                className="bk-hero-image"
                src={s.image}
                alt={s.title}
              />
            </div>
          ))}
        </div>
        {slides.length > 1 && (
          <div className="bk-dots">
            {slides.map((s, i) => (
              <button
                aria-label={'Banner ' + (i + 1)}
                aria-pressed={i === safeActive}
                key={s.id}
                onClick={() => setActive(i)}
                className={i === safeActive ? 'selected' : ''}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
