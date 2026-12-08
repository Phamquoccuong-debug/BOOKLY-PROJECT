const CURRENT_YEAR = 2026

export function Footer() {
  const navLinks = [
    { label: 'Trang chủ', href: '#/discover' },
    { label: 'Mục lục sách', href: '#/books' },
    { label: 'Thể loại', href: '#categories' },
    { label: 'Đăng nhập', href: '#/login' },
  ]

  return (
    <footer className="bg-[#111111] text-[#F8F8F5] border-t-[1.5px] border-[#111111] mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 border-b border-white/15">
          {/* Col 1: Brand Index */}
          <div className="md:col-span-5 py-10 md:pr-8 md:border-r border-white/15 space-y-4">
            <a href="#/discover" className="inline-flex items-center gap-2.5" aria-label="Trang chủ BOOKLY">
              <span className="text-2xl font-black tracking-tighter text-white">BOOKLY</span>
              <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 bg-[#D9381E] text-white">
                VN/26
              </span>
            </a>
            <p className="text-sm text-white/70 leading-relaxed max-w-sm">
              Hiệu sách trực tuyến thiết kế tinh gọn — dữ liệu đầu sách và tồn kho đồng bộ trực tiếp từ hệ thống kho BOOKLY.
            </p>
          </div>

          {/* Col 2: Navigation */}
          <div className="md:col-span-3 py-10 md:px-8 md:border-r border-white/15 space-y-4">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/50">
              01 / Điều hướng
            </h3>
            <ul className="space-y-2.5 text-sm">
              {navLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-white/80 hover:text-[#D9381E] transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 3: Store Operations */}
          <div className="md:col-span-4 py-10 md:pl-8 space-y-4">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/50">
              02 / Giao nhận &amp; Thanh toán
            </h3>
            <ul className="space-y-2.5 text-sm text-white/75">
              <li>Giao hàng toàn quốc với biểu phí công khai từ hệ thống.</li>
              <li>Thanh toán khi nhận hàng (COD) hoặc qua cổng VNPAY.</li>
              <li>Kiểm tra tồn kho khả dụng theo thời gian thực khi đặt đơn.</li>
            </ul>
          </div>
        </div>

        {/* Bottom Colophon */}
        <div className="py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 font-mono text-xs text-white/50">
          <span>© {CURRENT_YEAR} BOOKLY. BẢN QUYỀN ĐƯỢC BẢO LƯU.</span>
          <span>HIỆU SÁCH TRỰC TUYẾN / SWISS GRID EDITION</span>
        </div>
      </div>
    </footer>
  )
}
