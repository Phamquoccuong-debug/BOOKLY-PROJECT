import { useState } from 'react'

const a = '/figma/'

const columns: Array<{ title: string; items: string[] }> = [
  {
    title: 'Khám phá',
    items: [
      'Tất cả đầu sách',
      'Sách mới phát hành',
      'Sách bán chạy',
      'Góc đọc sách',
    ],
  },
  {
    title: 'Chính sách',
    items: [
      'Chính sách bảo mật',
      'Chính sách đổi trả',
      'Chính sách vận chuyển',
      'Điều khoản sử dụng',
    ],
  },
  {
    title: 'Hỗ trợ khách hàng',
    items: [
      'Chương trình ưu đãi',
      'Phương thức thanh toán',
      'Theo dõi đơn hàng',
      'Câu hỏi thường gặp',
    ],
  },
]

const directHref: Record<string, string> = {
  'Tất cả đầu sách': '#/books',
  'Sách mới phát hành': '#/books?view=new',
  'Sách bán chạy': '#/books?view=best',
  'Góc đọc sách': '#/reading',
  'Chương trình ưu đãi': '#/offers',
  'Theo dõi đơn hàng': '#/orders',
}

const policyDetails: Record<string, { summary: string; bullets: string[] }> = {
  'Chính sách bảo mật': {
    summary:
      'BooKory cam kết bảo vệ thông tin cá nhân và dữ liệu giao dịch của khách hàng theo tiêu chuẩn bảo mật hiện hành.',
    bullets: [
      'Thông tin họ tên, email, số điện thoại và địa chỉ giao hàng chỉ được dùng để xử lý đơn hàng và hỗ trợ khách hàng.',
      'Phiên đăng nhập được bảo vệ bằng HttpOnly Cookie và mã xác thực chống giả mạo yêu cầu (CSRF).',
      'Khách hàng có thể cập nhật hồ sơ hoặc sổ địa chỉ bất kỳ lúc nào tại trang Tài khoản.',
    ],
  },
  'Chính sách đổi trả': {
    summary:
      'Hỗ trợ đổi trả miễn phí trong vòng 7 ngày kể từ khi nhận sách nếu sản phẩm gặp lỗi phát sinh từ nhà xuất bản hoặc vận chuyển.',
    bullets: [
      'Áp dụng cho sách bị rách, mờ in, thiếu trang, sai tựa sách hoặc hư hỏng bao bì trong quá trình giao hàng.',
      'Sản phẩm đổi trả cần giữ nguyên trạng, chưa qua sử dụng và kèm mã đơn hàng.',
      'Liên hệ bộ phận CSKH qua hotline hoặc email hỗ trợ để được tiếp nhận trong vòng 24 giờ.',
    ],
  },
  'Chính sách vận chuyển': {
    summary:
      'BooKory giao sách toàn quốc với quy cách đóng gói chống sốc cẩn thận và mức phí vận chuyển hiển thị minh bạch ngay tại bước đặt hàng.',
    bullets: [
      'Thời gian giao dự kiến: 1–2 ngày làm việc tại nội thành và 2–5 ngày làm việc với các tỉnh thành khác.',
      'Phí vận chuyển được tính cố định theo biểu phí hiện hành của cửa hàng trước khi bạn xác nhận đặt mua.',
      'Khách hàng có thể kiểm tra tình trạng đơn hàng theo thời gian thực tại mục Theo dõi đơn hàng.',
    ],
  },
  'Điều khoản sử dụng': {
    summary:
      'Khi tạo tài khoản và mua sắm trên BooKory, bạn đồng ý tuân thủ các quy định về đặt hàng, thanh toán và đánh giá sản phẩm.',
    bullets: [
      'Giá bán và tồn kho khả dụng của từng đầu sách được cập nhật tự động theo hệ thống kho.',
      'Đơn hàng thanh toán trực tuyến qua VNPAY được giữ chỗ tồn kho tối đa 15 phút trước khi hoàn tất giao dịch.',
      'Chỉ khách hàng đã hoàn tất nhận sách mới có thể gửi đánh giá sản phẩm nhằm đảm bảo tính khách quan.',
    ],
  },
  'Phương thức thanh toán': {
    summary:
      'BooKory hỗ trợ hai phương thức thanh toán tiện lợi và minh bạch cho mọi đơn hàng.',
    bullets: [
      'Thanh toán khi nhận hàng (COD): Thanh toán trực tiếp bằng tiền mặt cho nhân viên giao hàng khi nhận sách.',
      'Thanh toán trực tuyến qua VNPAY: Xác nhận giao dịch nhanh chóng, tự động cập nhật trạng thái đơn hàng.',
      'Bạn có thể áp dụng thêm mã ưu đãi hợp lệ tại giỏ hàng hoặc trang thanh toán trước khi xác nhận đơn.',
    ],
  },
  'Câu hỏi thường gặp': {
    summary:
      'Một số giải đáp nhanh giúp bạn mua sắm thuận tiện hơn tại BooKory.',
    bullets: [
      'Tôi có thể hủy đơn sau khi đặt không? Bạn có thể tự hủy đơn trực tiếp khi đơn chưa chuyển sang trạng thái Đang giao hàng.',
      'Làm sao xem trước nội dung sách? Nhấn nút "Đọc thử" ngay tại trang chi tiết của những cuốn sách có bản xem trước.',
      'Làm sao nhận mã giảm giá? Xem tất cả mã ưu đãi đang hoạt động tại mục Ưu đãi trên thanh điều hướng.',
    ],
  },
}

const socials = [
  { icon: 'fd783e99f14eb5cf.svg', label: 'Facebook BooKory', href: '#/' },
  { icon: 'f854e178d78e159d.svg', label: 'Instagram BooKory', href: '#/' },
  { icon: 'eae5f485d556f79d.svg', label: 'YouTube BooKory', href: '#/' },
]

export function Footer() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [infoTitle, setInfoTitle] = useState('')

  const activePolicy = infoTitle ? policyDetails[infoTitle] : null

  return (
    <>
      <section className="bk-newsletter">
        <div className="bk-wrap">
          <h2>Nhận thông báo sách mới và ưu đãi</h2>
          <p>
            Những cuốn sách đáng đọc và chương trình ưu đãi dành riêng cho bạn,
            gửi trực tiếp qua email.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setMessage(
                'Cảm ơn bạn đã đăng ký! BooKory đã ghi nhận địa chỉ email của bạn.',
              )
              setEmail('')
            }}
          >
            <label>
              <img src={a + '6314cc04bfc82086.svg'} alt="" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Địa chỉ email của bạn"
                aria-label="Email nhận bản tin"
              />
            </label>
            <button type="submit" className="bk-primary">
              Đăng ký
            </button>
          </form>
          <small>
            {message ||
              'Bạn có thể hủy đăng ký bất cứ lúc nào. Thông tin của bạn luôn được bảo mật.'}
          </small>
        </div>
      </section>

      <footer className="bk-footer">
        <div className="bk-wrap bk-footer-grid">
          {columns.map((col) => (
            <div key={col.title}>
              <h3>{col.title}</h3>
              {col.items.map((item) =>
                directHref[item] ? (
                  <a href={directHref[item]} key={item}>
                    {item}
                  </a>
                ) : (
                  <button
                    type="button"
                    className="bk-foot-link"
                    key={item}
                    onClick={() => setInfoTitle(item)}
                  >
                    {item}
                  </button>
                ),
              )}
            </div>
          ))}

          <div>
            <h3>Liên hệ</h3>
            <p>Hotline: 1900 6868 (8:00 – 21:00)</p>
            <p>Email: hotro@bookory.vn</p>
            <p>Địa chỉ: 120 Nguyễn Văn Linh, TP. Hồ Chí Minh</p>
            <p>Kết nối cùng BooKory</p>
            <div className="bk-socials">
              {socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  aria-label={s.label}
                  title={s.label}
                >
                  <img src={a + s.icon} alt="" />
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="bk-wrap bk-footer-brand">
          <div>
            <a href="#/" aria-label="Trang chủ BooKory">
              <img
                src={a + '7908822ae946fb87.svg'}
                className="bk-logo"
                alt="BooKory"
              />
            </a>
            <p>Mở trang sách, mở ngàn thế giới.</p>
          </div>
          <div>
            <p>Thanh toán linh hoạt &amp; an toàn</p>
            <div className="bk-payment-logos">
              <b>VNPAY</b>
              <b>COD</b>
            </div>
          </div>
        </div>

        <div className="bk-wrap bk-footer-bottom">
          <span>© 2026 BooKory. Bảo lưu mọi quyền.</span>
          <span>Sách hay · Giá tốt · Đồng hành cùng người đọc</span>
        </div>

        {activePolicy && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="footer-policy-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setInfoTitle('')
            }}
          >
            <div className="w-full max-w-lg bg-white border border-[#e8e1d8] rounded-xl p-6 space-y-4 shadow-xl text-left">
              <div className="flex items-start justify-between gap-4 border-b border-[#e8e1d8] pb-3">
                <h3
                  id="footer-policy-title"
                  className="text-lg font-bold text-[#1e1e1e] !m-0"
                >
                  {infoTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setInfoTitle('')}
                  aria-label="Đóng"
                  className="text-sm font-bold text-[#666] hover:text-[#1e1e1e] px-1.5 py-0.5 cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <p className="text-sm text-[#374151] leading-relaxed">
                {activePolicy.summary}
              </p>
              <ul className="space-y-2 text-sm text-[#4B5563] list-disc pl-5">
                {activePolicy.bullets.map((b) => (
                  <li key={b} className="leading-relaxed">
                    {b}
                  </li>
                ))}
              </ul>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  className="bk-primary"
                  onClick={() => setInfoTitle('')}
                >
                  Đã hiểu
                </button>
              </div>
            </div>
          </div>
        )}
      </footer>
    </>
  )
}
