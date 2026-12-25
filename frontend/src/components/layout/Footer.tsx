import { useState } from 'react'
const a = '/figma/'
const columns = [
  [
    'Về chúng tôi',
    'Câu chuyện thương hiệu',
    'Hệ thống nhà sách',
    'Góc đọc sách',
    'Tuyển dụng',
  ],
  [
    'Chính sách',
    'Chính sách bảo mật',
    'Chính sách đổi trả',
    'Chính sách vận chuyển',
    'Điều khoản sử dụng',
  ],
  [
    'Hướng dẫn mua hàng',
    'Cách đặt hàng',
    'Phương thức thanh toán',
    'Theo dõi đơn hàng',
    'Câu hỏi thường gặp',
  ],
]
const href: Record<string, string> = {
  'Góc đọc sách': '#/reading',
  'Theo dõi đơn hàng': '#/orders',
  'Cách đặt hàng': '#/books',
}
export function Footer() {
  const [email, setEmail] = useState(''),
    [message, setMessage] = useState(''),
    [info, setInfo] = useState('')
  return (
    <>
      <section className="bk-newsletter">
        <div className="bk-wrap">
          <h2>Nhận thông báo sách mới và ưu đãi (mô phỏng)</h2>
          <p>
            Những cuốn sách đáng đọc và ưu đãi dành riêng cho bạn, gửi qua
            email.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setMessage('Đã ghi nhận đăng ký trong phiên mô phỏng.')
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
            <button className="bk-primary">Đăng ký</button>
          </form>
          <small>
            {message ||
              'Bạn có thể hủy đăng ký bất cứ lúc nào. Thông tin của bạn luôn được bảo mật.'}
          </small>
        </div>
      </section>
      <footer className="bk-footer">
        <div className="bk-wrap bk-footer-grid">
          {columns.map(([title, ...links]) => (
            <div key={title}>
              <h3>{title}</h3>
              {links.map((x) =>
                href[x] ? (
                  <a href={href[x]} key={x}>
                    {x}
                  </a>
                ) : (
                  <button
                    className="bk-foot-link"
                    key={x}
                    onClick={() => setInfo(x)}
                  >
                    {x}
                  </button>
                ),
              )}
            </div>
          ))}
          <div>
            <h3>Liên hệ</h3>
            <p>Hotline: chưa cập nhật</p>
            <p>Email hỗ trợ: chưa cập nhật</p>
            <p>Hỗ trợ: 8:00 – 21:00 mỗi ngày</p>
            <p>Kết nối cùng chúng tôi</p>
            <div className="bk-socials">
              {[
                'fd783e99f14eb5cf.svg',
                'f854e178d78e159d.svg',
                'eae5f485d556f79d.svg',
              ].map((x) => (
                <img key={x} src={a + x} alt="Mạng xã hội" />
              ))}
            </div>
          </div>
        </div>
        <div className="bk-wrap bk-footer-brand">
          <div>
            <img
              src={a + '7908822ae946fb87.svg'}
              className="bk-logo"
              alt="Bookory"
            />
            <p>Mở trang sách, mở ngàn thế giới.</p>
          </div>
          <div>
            <p>Thanh toán linh hoạt & an toàn</p>
            <div className="bk-payment-logos">
              <b>VNPAY (mô phỏng)</b>
              <b>COD</b>
            </div>
          </div>
        </div>
        <div className="bk-wrap bk-footer-bottom">
          <span>© 2026 Bookory. Bảo lưu mọi quyền.</span>
          <span>Sách hay · Giá tốt · Đồng hành cùng bạn</span>
        </div>
        {info && (
          <dialog open className="bk-footer-dialog">
            <h3>{info}</h3>
            <p>
              Thông tin này đang được hoàn thiện trong đồ án Bookory. Liên hệ bộ
              phận hỗ trợ để được hướng dẫn.
            </p>
            <button className="bk-primary" onClick={() => setInfo('')}>
              Đóng
            </button>
          </dialog>
        )}
      </footer>
    </>
  )
}
