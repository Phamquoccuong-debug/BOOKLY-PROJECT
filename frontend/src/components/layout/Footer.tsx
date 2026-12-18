import { useAuth } from '../../context/useAuth'

const CURRENT_YEAR = 2026

export function Footer() {
  const { user, status: authStatus } = useAuth()
  const isAuthenticated = authStatus === 'authenticated' && user !== null
  const isCustomer = isAuthenticated && user.role === 'Customer'

  return (
    <footer className="bg-[#FAF5EE] border-t border-[#E5DDD2] text-[#374151] mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8">
        {/* 4-Column Store Links */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-[#E5DDD2]">
          {/* Col 1: About */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#1F2937]">Về BOOKLY</h3>
            <p className="text-sm leading-relaxed text-[#4B5563]">
              Hiệu sách trực tuyến mang đến trải nghiệm chọn sách dễ dàng, dữ liệu đầu sách và tồn kho đồng bộ trực tiếp theo thời gian thực.
            </p>
          </div>

          {/* Col 2: Explore */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#1F2937]">Khám phá</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <a href="#/" className="hover:text-[#B63A2E] transition-colors">
                  Trang chủ
                </a>
              </li>
              <li>
                <a href="#/books" className="hover:text-[#B63A2E] transition-colors">
                  Mục lục sách
                </a>
              </li>
              <li>
                <a href="#categories" className="hover:text-[#B63A2E] transition-colors">
                  Thể loại nổi bật
                </a>
              </li>
              {isCustomer ? (
                <li>
                  <a href="#/orders" className="hover:text-[#B63A2E] transition-colors">
                    Đơn hàng của tôi
                  </a>
                </li>
              ) : !isAuthenticated ? (
                <li>
                  <a href="#/login" className="hover:text-[#B63A2E] transition-colors">
                    Đăng nhập tài khoản
                  </a>
                </li>
              ) : null}
            </ul>
          </div>

          {/* Col 3: Shopping Guide */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#1F2937]">Hỗ trợ mua hàng</h3>
            <ul className="space-y-2 text-sm text-[#4B5563]">
              <li>Giao hàng toàn quốc với biểu phí công khai</li>
              <li>Thanh toán khi nhận hàng (COD)</li>
              <li>Thanh toán trực tuyến qua VNPAY</li>
              <li>Tự động giữ hàng 15 phút khi thanh toán VNPAY</li>
            </ul>
          </div>

          {/* Col 4: Contact & Hours */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#1F2937]">Liên hệ</h3>
            <ul className="space-y-2 text-sm text-[#4B5563]">
              <li>Email: hotro@bookly.vn</li>
              <li>Giờ hỗ trợ: 08:00 – 21:00 mỗi ngày</li>
              <li>Hệ thống hiệu sách trực tuyến BOOKLY</li>
            </ul>
          </div>
        </div>

        {/* Bottom Brand & Payment Strip */}
        <div className="pt-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <a
              href="#/"
              className="inline-flex items-center gap-2 font-serif text-xl font-bold tracking-tight text-[#B63A2E]"
              aria-label="Trang chủ BOOKLY"
            >
              Bookly
            </a>
            <p className="text-xs text-[#4B5563]">
              Mở trang sách, mở ngàn thế giới. &copy; {CURRENT_YEAR} BOOKLY.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#4B5563] mr-1">Thanh toán hỗ trợ:</span>
            <span className="px-3 py-1.5 rounded-none bg-white border border-[#DDD2C2] text-xs font-semibold text-[#1F2937]">
              Tiền mặt (COD)
            </span>
            <span className="px-3 py-1.5 rounded-none bg-white border border-[#DDD2C2] text-xs font-semibold text-[#1D4ED8]">
              VNPAY
            </span>
          </div>
        </div>
      </div>
    </footer>
  )
}
