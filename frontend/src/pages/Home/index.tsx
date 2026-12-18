import { useAuth } from '../../context/useAuth'
import { HeroSection } from './components/HeroSection'
import { CategorySection } from './components/CategorySection'
import { FeaturedBooks } from './components/FeaturedBooks'
import { NewArrivals } from './components/NewArrivals'

const TRUST_ITEMS = [
  {
    title: 'Giao hàng toàn quốc',
    description: 'Biểu phí vận chuyển minh bạch, cập nhật trực tiếp từ hệ thống.',
    icon: (
      <svg
        className="w-5 h-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
        <path d="M15 18H9" />
        <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
        <circle cx="17" cy="18" r="2" />
        <circle cx="7" cy="18" r="2" />
      </svg>
    ),
  },
  {
    title: 'Tồn kho thời gian thực',
    description: 'Hiển thị chính xác số lượng khả dụng và tự động giữ hàng khi đặt.',
    icon: (
      <svg
        className="w-5 h-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m7.5 4.27 9 5.15" />
        <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
        <path d="m3.3 7 8.7 5 8.7-5" />
        <path d="M12 22V12" />
      </svg>
    ),
  },
  {
    title: 'Thanh toán an toàn',
    description: 'Linh hoạt lựa chọn thanh toán khi nhận hàng (COD) hoặc qua VNPAY.',
    icon: (
      <svg
        className="w-5 h-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    ),
  },
  {
    title: 'Thông tin xuất bản rõ ràng',
    description: 'Đầy đủ tác giả, nhà xuất bản, mã ISBN và mô tả chi tiết cho từng cuốn.',
    icon: (
      <svg
        className="w-5 h-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    ),
  },
] as const

export function Home() {
  const { user, status: authStatus } = useAuth()
  const isCustomer = authStatus === 'authenticated' && user?.role === 'Customer'
  const ordersHref = isCustomer ? '#/orders' : '#/login?redirect=%23%2Forders'

  return (
    <main className="flex-1 w-full bg-white">
      <HeroSection />
      <CategorySection />
      <NewArrivals />
      <FeaturedBooks />

      {/* Dual Editorial Highlight Cards */}
      <section aria-label="Điểm nhấn dịch vụ BOOKLY" className="bg-white py-6 sm:py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Left Warm Cream Banner */}
            <div className="rounded-none bg-[#F7EFE6] border border-[#E2D6C5] p-7 sm:p-8 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#B63A2E]">
                  MỤC LỤC PHONG PHÚ
                </p>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#1F2937] leading-snug">
                  Tìm đúng cuốn sách theo thể loại &amp; tác giả
                </h2>
                <p className="text-sm text-[#374151] leading-relaxed max-w-md">
                  Lọc nhanh theo danh mục, khoảng giá và sắp xếp theo ngày phát hành trong toàn bộ kho sách BOOKLY.
                </p>
              </div>
              <div>
                <a
                  href="#/books"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-none bg-[#B63A2E] hover:bg-[#9E2E24] text-white text-sm font-semibold transition-colors"
                >
                  <span>Khám phá mục lục</span>
                  <span aria-hidden="true">&rarr;</span>
                </a>
              </div>
            </div>

            {/* Right Terracotta Banner */}
            <div className="rounded-none bg-[#B63A2E] border border-[#9E2E24] text-white p-7 sm:p-8 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FCE4DF]">
                  ĐẶT HÀNG THUẬN TIỆN
                </p>
                <h2 className="font-serif text-xl sm:text-2xl font-bold leading-snug">
                  Theo dõi đơn hàng &amp; thanh toán chủ động
                </h2>
                <p className="text-sm text-white/90 leading-relaxed max-w-md">
                  Kiểm tra trạng thái xử lý, mã giao dịch VNPAY hoặc hủy đơn nhanh chóng ngay trong mục Đơn hàng của bạn.
                </p>
              </div>
              <div>
                <a
                  href={ordersHref}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-none bg-white hover:bg-[#FAF5EE] text-[#B63A2E] text-sm font-semibold transition-colors"
                >
                  <span>{isCustomer ? 'Xem đơn hàng của tôi' : 'Đăng nhập để theo dõi'}</span>
                  <span aria-hidden="true">&rarr;</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Trust Strip */}
      <section aria-label="Cam kết từ BOOKLY" className="bg-white pt-4 pb-12 sm:pb-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {TRUST_ITEMS.map((item) => (
              <div
                key={item.title}
                className="rounded-none bg-[#FAF8F5] border border-[#E5DDD2] p-5 flex flex-col items-center text-center gap-2.5"
              >
                <span className="w-10 h-10 rounded-none bg-white border border-[#E5DDD2] text-[#B63A2E] inline-flex items-center justify-center">
                  {item.icon}
                </span>
                <h3 className="text-sm font-bold text-[#1F2937]">{item.title}</h3>
                <p className="text-xs text-[#4B5563] leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}
