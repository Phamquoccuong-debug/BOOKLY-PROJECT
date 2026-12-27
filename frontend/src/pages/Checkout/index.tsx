import { VoucherBox } from '../../components/ui/VoucherBox'
import { useVoucherQuote } from '../../components/ui/useVoucherQuote'
import { useEffect, useState, type FormEvent } from 'react'
import { resolveMediaUrl } from '../../config/api'
import { useAuth } from '../../context/useAuth'
import { useCart } from '../../context/useCart'
import { getAddresses, type Address } from '../../services/accountService'
import { getShippingFee } from '../../services/settingsService'
import { formatPriceVnd } from '../../services/bookService'
import { checkoutOrder } from '../../services/orderService'
import type { PaymentMethod } from '../../types/order'
const blank = {
  receiverName: '',
  receiverPhone: '',
  province: '',
  district: '',
  ward: '',
  addressLine: '',
}
const phone = /^[0-9+\-\s]{8,20}$/
export function CheckoutPage() {
  const { user, status } = useAuth(),
    cart = useCart()
  const params = new URLSearchParams(location.hash.split('?')[1] || ''),
    raw = params.get('selected')
  const ids = raw === null ? undefined : raw.split(',').map(Number)
  const invalidIds =
    ids !== undefined &&
    (ids.length === 0 ||
      ids.length > 200 ||
      new Set(ids).size !== ids.length ||
      ids.some((n) => !Number.isInteger(n) || n <= 0))
  const items = cart.items.filter(
      (x) => ids === undefined || ids.includes(x.bookId),
    ),
    invalidSelection =
      invalidIds || (ids !== undefined && items.length !== ids.length)
  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0)
  const [form, setForm] = useState(blank),
    [addresses, setAddresses] = useState<Address[]>([]),
    [addressChoice, setAddressChoice] = useState(''),
    [addressLoading, setAddressLoading] = useState(true)
  const [paymentMethod, setMethod] = useState<PaymentMethod>('COD'),
    [shipping, setShipping] = useState<number | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const customer = status === 'authenticated' && user?.role === 'Customer'
  const voucher = useVoucherQuote(
    items.map((x) => x.bookId),
    subtotal,
    customer && !invalidSelection && items.length > 0,
    params.get('voucher') || '',
  )
  const fee = voucher.quote?.shippingFee ?? shipping
  const discount = voucher.quote?.discountAmount ?? 0
  function choose(a: Address) {
    setAddressChoice(String(a.id))
    setForm({
      receiverName: a.receiverName,
      receiverPhone: a.phone,
      province: a.province,
      district: a.district,
      ward: a.ward,
      addressLine: a.addressLine,
    })
  }
  useEffect(() => {
    if (!customer) return
    let live = true
    void (async () => {
      await Promise.resolve()
      if (!live) return
      setAddressLoading(true)
      setForm({ ...blank, receiverName: user?.fullName || '' })
      try {
        const a = await getAddresses()
        if (live) {
          setAddresses(a)
          const def = a.find((x) => x.isDefault)
          if (def) choose(def)
        }
      } catch (e) {
        if (live) setError(String(e))
      } finally {
        if (live) setAddressLoading(false)
      }
    })()
    void getShippingFee().then((r) => {
      if (live) {
        if (r.ok) setShipping(r.data.shippingFee)
        else setError(r.message)
      }
    })
    return () => {
      live = false
    }
  }, [customer, user?.userId, user?.fullName])
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (
      invalidSelection ||
      !items.length ||
      items.some((x) => !x.isAvailable) ||
      fee === null ||
      busy ||
      voucher.busy ||
      voucher.needsApply
    )
      return
    if (!phone.test(form.receiverPhone.trim())) {
      setError('Số điện thoại không hợp lệ.')
      return
    }
    setBusy(true)
    try {
      const r = await checkoutOrder({
        ...form,
        paymentMethod,
        selectedBookIds: ids,
        promotionCode: voucher.quote?.code,
      })
      if (r.ok) {
        await cart.refreshCart()
        window.location.assign('#/orders/' + r.data.id)
      } else setError(r.message)
    } finally {
      setBusy(false)
    }
  }
  const input = (
    key: keyof typeof form,
    label: string,
    max: number,
    kind = 'text',
  ) => (
    <label>
      {label}
      <input
        name={key}
        type={kind}
        required
        maxLength={max}
        value={form[key]}
        onChange={(e) => setForm((v) => ({ ...v, [key]: e.target.value }))}
      />
    </label>
  )
  return (
    <main className="bk-commerce">
      <div className="bk-wrap">
        <div className="bk-breadcrumb">
          <a href="#/">Trang chủ</a> / <a href="#/cart">Giỏ hàng</a> / Thanh
          toán
        </div>
        <h1>Thanh toán</h1>
        {status === 'loading' || cart.loading ? (
          <p>Đang tải…</p>
        ) : !customer ? (
          <div className="bk-panel">
            <h2>Vui lòng đăng nhập</h2>
            <a
              className="bk-primary"
              href={'#/login?redirect=' + encodeURIComponent(location.hash)}
            >
              Đăng nhập
            </a>
          </div>
        ) : invalidSelection || !items.length ? (
          <div className="bk-panel">
            <h2>Danh sách sách chọn không còn hợp lệ</h2>
            <a className="bk-primary" href="#/cart">
              Quay lại giỏ hàng
            </a>
          </div>
        ) : (
          <form onSubmit={submit} className="bk-checkout-layout">
            <div className="bk-checkout-fields">
              <section>
                <div className="bk-checkout-title">
                  <h2>Thông tin giao hàng</h2>
                  {addresses.length > 0 && (
                    <select
                      aria-label="Địa chỉ đã lưu"
                      value={addressChoice}
                      onChange={(e) => {
                        const a = addresses.find(
                          (x) => String(x.id) === e.target.value,
                        )
                        if (a) choose(a)
                        else setAddressChoice('')
                      }}
                    >
                      <option value="">Nhập địa chỉ khác</option>
                      {addresses.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.addressLine}
                          {a.isDefault ? ' (Mặc định)' : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                {addressLoading ? (
                  <p>Đang tải địa chỉ…</p>
                ) : (
                  <div className="bk-checkout-form">
                    <div className="bk-checkout-two">
                      {input('receiverName', 'Họ và tên', 150)}
                      {input('receiverPhone', 'Số điện thoại', 20, 'tel')}
                    </div>
                    <label>
                      Email
                      <input value={user?.email || ''} readOnly />
                    </label>
                    <div className="bk-checkout-two">
                      {input('province', 'Tỉnh/Thành phố', 100)}
                      {input('district', 'Quận/Huyện', 100)}
                    </div>
                    {input('ward', 'Phường/Xã', 100)}
                    {input('addressLine', 'Địa chỉ cụ thể', 255)}
                  </div>
                )}
              </section>
              <section>
                <h2>Cách vận chuyển</h2>
                <label className="bk-radio selected">
                  <input type="radio" checked readOnly name="shipping" />
                  Giao hàng tiêu chuẩn{' '}
                  <span>{fee === null ? 'Đang tải' : formatPriceVnd(fee)}</span>
                </label>
              </section>
              <section>
                <h2>Phương thức thanh toán</h2>
                <label
                  className={
                    'bk-radio ' + (paymentMethod === 'COD' ? 'selected' : '')
                  }
                >
                  <input
                    id="pay-cod"
                    type="radio"
                    checked={paymentMethod === 'COD'}
                    onChange={() => setMethod('COD')}
                    name="paymentMethod"
                  />
                  Thanh toán khi nhận hàng (COD)
                </label>
                <label
                  className={
                    'bk-radio ' + (paymentMethod === 'VNPAY' ? 'selected' : '')
                  }
                >
                  <input
                    id="pay-vnpay"
                    type="radio"
                    checked={paymentMethod === 'VNPAY'}
                    onChange={() => setMethod('VNPAY')}
                    name="paymentMethod"
                  />
                  Thanh toán qua VNPAY
                </label>
              </section>
            </div>
            <aside className="bk-commerce-summary">
              <VoucherBox
                voucher={voucher}
                enabled={!invalidSelection && items.length > 0}
              />
              <h2>Tóm tắt đơn hàng</h2>
              <div className="bk-checkout-items">
                {items.map((i) => (
                  <div key={i.bookId}>
                    {i.coverImageUrl && (
                      <img src={resolveMediaUrl(i.coverImageUrl)} alt="" />
                    )}
                    <span>
                      {i.title}
                      <small>x{i.quantity}</small>
                    </span>
                    <b>{formatPriceVnd(i.lineTotal)}</b>
                  </div>
                ))}
              </div>
              <dl>
                <div>
                  <dt>Tiền sách</dt>
                  <dd>{formatPriceVnd(subtotal)}</dd>
                </div>
                <div>
                  <dt>Giảm giá</dt>
                  <dd>{formatPriceVnd(discount)}</dd>
                </div>
                <div>
                  <dt>Phí vận chuyển</dt>
                  <dd>{fee === null ? 'Đang tải' : formatPriceVnd(fee)}</dd>
                </div>
              </dl>
              <div className="bk-total">
                <b>Tổng thanh toán</b>
                <strong>
                  {fee === null
                    ? '—'
                    : formatPriceVnd(subtotal + fee - discount)}
                </strong>
              </div>
              {items.some((i) => !i.isAvailable) && (
                <p role="alert">Có sách không còn đủ tồn kho.</p>
              )}
              {error && (
                <p role="alert" className="bk-notice">
                  {error}
                </p>
              )}
              <button
                className="bk-primary"
                disabled={
                  busy ||
                  addressLoading ||
                  voucher.busy ||
                  voucher.needsApply ||
                  fee === null ||
                  items.some((i) => !i.isAvailable) ||
                  cart.pendingBookIds.length > 0
                }
                type="submit"
              >
                {busy ? 'Đang đặt hàng…' : 'Đặt hàng'}
              </button>
            </aside>
          </form>
        )}
      </div>
    </main>
  )
}
