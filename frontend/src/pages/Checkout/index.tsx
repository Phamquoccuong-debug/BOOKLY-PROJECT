import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../../context/useAuth'
import { useCart } from '../../context/useCart'
import { formatPriceVnd } from '../../services/bookService'
import { checkoutOrder } from '../../services/orderService'
import { getShippingFee } from '../../services/settingsService'
import type { PaymentMethod } from '../../types/order'

const PHONE_RE = /^[0-9+\-\s]{8,20}$/

interface CheckoutFormErrors {
  receiverName?: string
  receiverPhone?: string
  province?: string
  district?: string
  ward?: string
  addressLine?: string
}

export function CheckoutPage() {
  const { user, status: authStatus } = useAuth()
  const { items, totalQuantity, subtotal, loading: cartLoading, refreshCart } = useCart()

  const [receiverName, setReceiverName] = useState('')
  const [nameInitialized, setNameInitialized] = useState(false)
  const [receiverPhone, setReceiverPhone] = useState('')
  const [province, setProvince] = useState('')
  const [district, setDistrict] = useState('')
  const [ward, setWard] = useState('')
  const [addressLine, setAddressLine] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD')
  const [formErrors, setFormErrors] = useState<CheckoutFormErrors>({})

  const [shippingFee, setShippingFee] = useState<number | null>(null)
  const [shippingLoading, setShippingLoading] = useState(true)
  const [shippingError, setShippingError] = useState<string | null>(null)

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  if (!nameInitialized && authStatus === 'authenticated' && user?.fullName) {
    setNameInitialized(true)
    setReceiverName(user.fullName)
  }

  const loadShippingFee = useCallback(async () => {
    setShippingLoading(true)
    setShippingError(null)
    const res = await getShippingFee()
    if (res.ok) {
      setShippingFee(res.data.shippingFee)
    } else {
      setShippingFee(null)
      setShippingError(res.message)
    }
    setShippingLoading(false)
  }, [])

  useEffect(() => {
    if (authStatus !== 'authenticated' || user?.role !== 'Customer') return
    let active = true

    async function init() {
      setShippingLoading(true)
      setShippingError(null)
      const res = await getShippingFee()
      if (!active) return
      if (res.ok) {
        setShippingFee(res.data.shippingFee)
      } else {
        setShippingFee(null)
        setShippingError(res.message)
      }
      setShippingLoading(false)
    }

    void init()
    return () => {
      active = false
    }
  }, [authStatus, user?.role])

  if (authStatus === 'loading') {
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="border border-[#D4D1C7] bg-white p-10 animate-pulse space-y-4">
            <div className="h-6 w-48 bg-[#E6E4DC]" />
            <div className="h-28 bg-[#ECEAE3]" />
          </div>
        </div>
      </main>
    )
  }

  if (authStatus === 'unauthenticated') {
    const loginHref = `#/login?redirect=${encodeURIComponent('#/checkout')}`
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-16 sm:py-24">
        <div className="max-w-xl mx-auto px-4">
          <div className="border-[1.5px] border-[#111111] bg-white p-8 sm:p-10 space-y-5">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#D9381E]">
              YÊU CẦU ĐĂNG NHẬP
            </p>
            <h1 className="text-2xl sm:text-3xl font-black uppercase text-[#111111]">
              Đăng nhập để đặt hàng
            </h1>
            <p className="text-sm text-[#555550] leading-relaxed">
              Vui lòng đăng nhập bằng tài khoản khách hàng để tiếp tục thanh toán giỏ hàng của bạn.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href={loginHref}
                className="px-6 py-3 bg-[#111111] hover:bg-[#D9381E] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors"
              >
                Đăng nhập ngay
              </a>
              <a
                href="#/books"
                className="px-6 py-3 border border-[#111111] bg-white text-[#111111] hover:bg-[#111111] hover:text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors"
              >
                Về mục lục sách
              </a>
            </div>
          </div>
        </div>
      </main>
    )
  }

  if (user?.role !== 'Customer') {
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-16 sm:py-24">
        <div className="max-w-xl mx-auto px-4">
          <div className="border-[1.5px] border-[#111111] bg-white p-8 sm:p-10 space-y-5">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#D9381E]">
              403 / DÀNH CHO KHÁCH HÀNG
            </p>
            <h1 className="text-2xl sm:text-3xl font-black uppercase text-[#111111]">
              Tài khoản quản trị không thể đặt hàng
            </h1>
            <p className="text-sm text-[#555550]">
              Chỉ tài khoản <strong>Customer</strong> mới được thực hiện thao tác đặt hàng.
            </p>
            <a
              href="#/admin/orders"
              className="inline-block px-6 py-3 bg-[#111111] hover:bg-[#D9381E] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors"
            >
              Mở Quản trị đơn hàng
            </a>
          </div>
        </div>
      </main>
    )
  }

  const hasUnavailableItems = items.some((i) => !i.isAvailable)
  const isCartEmpty = items.length === 0
  const totalAmount = shippingFee !== null ? subtotal + shippingFee : null

  const validateForm = (): CheckoutFormErrors => {
    const errs: CheckoutFormErrors = {}
    if (!receiverName.trim()) errs.receiverName = 'Vui lòng nhập tên người nhận.'
    else if (receiverName.trim().length > 150) errs.receiverName = 'Tên người nhận tối đa 150 ký tự.'

    const trimmedPhone = receiverPhone.trim()
    if (!trimmedPhone) errs.receiverPhone = 'Vui lòng nhập số điện thoại người nhận.'
    else if (!PHONE_RE.test(trimmedPhone)) errs.receiverPhone = 'Số điện thoại không hợp lệ (8–20 ký tự số).'

    if (!province.trim()) errs.province = 'Vui lòng nhập Tỉnh/Thành phố.'
    else if (province.trim().length > 100) errs.province = 'Tối đa 100 ký tự.'

    if (!district.trim()) errs.district = 'Vui lòng nhập Quận/Huyện.'
    else if (district.trim().length > 100) errs.district = 'Tối đa 100 ký tự.'

    if (!ward.trim()) errs.ward = 'Vui lòng nhập Phường/Xã.'
    else if (ward.trim().length > 100) errs.ward = 'Tối đa 100 ký tự.'

    if (!addressLine.trim()) errs.addressLine = 'Vui lòng nhập địa chỉ chi tiết.'
    else if (addressLine.trim().length > 255) errs.addressLine = 'Địa chỉ tối đa 255 ký tự.'

    return errs
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitError(null)

    if (isCartEmpty || hasUnavailableItems || shippingFee === null) return

    const errs = validateForm()
    setFormErrors(errs)
    if (Object.keys(errs).length > 0) return

    setSubmitting(true)
    try {
      const res = await checkoutOrder({
        receiverName: receiverName.trim(),
        receiverPhone: receiverPhone.trim(),
        province: province.trim(),
        district: district.trim(),
        ward: ward.trim(),
        addressLine: addressLine.trim(),
        paymentMethod,
      })

      if (res.ok) {
        await refreshCart()
        window.location.hash = `#/orders/${res.data.id}`
      } else {
        setSubmitError(res.message)
        if (res.code === 'order_conflict') {
          await refreshCart()
        }
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="flex-1 w-full bg-[#F8F8F5] py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="pb-5 border-b-[1.5px] border-[#111111] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#555550]">
              CHECKOUT / XÁC NHẬN ĐƠN HÀNG
            </p>
            <h1 className="text-3xl sm:text-4xl font-black uppercase text-[#111111] tracking-tight">
              Thanh toán đơn hàng
            </h1>
          </div>
          <a
            href="#/cart"
            className="font-mono text-xs font-bold uppercase tracking-wider text-[#111111] hover:text-[#D9381E] transition-colors"
          >
            &larr; Quay lại giỏ hàng
          </a>
        </div>

        {cartLoading ? (
          <div className="border border-[#D4D1C7] bg-white p-10 animate-pulse space-y-4">
            <div className="h-6 w-56 bg-[#E6E4DC]" />
            <div className="h-32 bg-[#ECEAE3]" />
          </div>
        ) : isCartEmpty ? (
          <div className="border-[1.5px] border-[#111111] bg-white p-12 text-center space-y-4">
            <h2 className="text-xl font-black uppercase text-[#111111]">Giỏ hàng của bạn đang trống</h2>
            <p className="text-sm text-[#555550]">
              Hãy thêm ít nhất một cuốn sách vào giỏ trước khi tiến hành đặt hàng.
            </p>
            <a
              href="#/books"
              className="inline-block px-6 py-3 bg-[#D9381E] hover:bg-[#111111] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors"
            >
              Khám phá sách
            </a>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Shipping & Payment Method */}
            <div className="lg:col-span-7 xl:col-span-8 space-y-6">
              {hasUnavailableItems && (
                <div role="alert" className="border-[1.5px] border-[#D9381E] bg-[#FDF4F3] p-4 text-xs sm:text-sm text-[#D9381E] font-medium flex flex-wrap items-center justify-between gap-3">
                  <span>
                    Một số sách trong giỏ đã hết hàng hoặc vượt quá tồn kho khả dụng. Vui lòng cập nhật lại giỏ hàng trước khi đặt đơn.
                  </span>
                  <a href="#/cart" className="font-mono font-bold underline uppercase">
                    Sửa giỏ hàng &rarr;
                  </a>
                </div>
              )}

              {submitError && (
                <div role="alert" className="border-[1.5px] border-[#D9381E] bg-[#FDF4F3] p-4 text-xs sm:text-sm text-[#D9381E] font-medium">
                  {submitError}
                </div>
              )}

              {/* Block 1: Recipient & Address */}
              <section className="bg-white border-[1.5px] border-[#111111]">
                <div className="px-6 py-3.5 border-b border-[#111111] bg-[#F0EFEA] font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#111111]">
                  01 / Thông tin giao hàng
                </div>

                <div className="p-6 space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="checkout-name" className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                        Họ và tên người nhận *
                      </label>
                      <input
                        id="checkout-name"
                        name="receiverName"
                        type="text"
                        value={receiverName}
                        onChange={(e) => {
                          setReceiverName(e.target.value)
                          if (formErrors.receiverName) setFormErrors((p) => ({ ...p, receiverName: undefined }))
                        }}
                        disabled={submitting}
                        placeholder="Nguyễn Văn A"
                        className={`w-full px-3.5 py-2.5 text-sm bg-[#F8F8F5] text-[#111111] border rounded-none focus:outline-hidden focus:bg-white ${
                          formErrors.receiverName ? 'border-[#D9381E]' : 'border-[#111111]'
                        }`}
                      />
                      {formErrors.receiverName && (
                        <p className="text-xs text-[#D9381E]">{formErrors.receiverName}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="checkout-phone" className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                        Số điện thoại *
                      </label>
                      <input
                        id="checkout-phone"
                        name="receiverPhone"
                        type="tel"
                        value={receiverPhone}
                        onChange={(e) => {
                          setReceiverPhone(e.target.value)
                          if (formErrors.receiverPhone) setFormErrors((p) => ({ ...p, receiverPhone: undefined }))
                        }}
                        disabled={submitting}
                        placeholder="0901234567"
                        className={`w-full px-3.5 py-2.5 text-sm bg-[#F8F8F5] text-[#111111] border rounded-none focus:outline-hidden focus:bg-white ${
                          formErrors.receiverPhone ? 'border-[#D9381E]' : 'border-[#111111]'
                        }`}
                      />
                      {formErrors.receiverPhone && (
                        <p className="text-xs text-[#D9381E]">{formErrors.receiverPhone}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="checkout-province" className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                        Tỉnh / Thành phố *
                      </label>
                      <input
                        id="checkout-province"
                        name="province"
                        type="text"
                        value={province}
                        onChange={(e) => {
                          setProvince(e.target.value)
                          if (formErrors.province) setFormErrors((p) => ({ ...p, province: undefined }))
                        }}
                        disabled={submitting}
                        placeholder="TP. Hồ Chí Minh"
                        className={`w-full px-3.5 py-2.5 text-sm bg-[#F8F8F5] text-[#111111] border rounded-none focus:outline-hidden focus:bg-white ${
                          formErrors.province ? 'border-[#D9381E]' : 'border-[#111111]'
                        }`}
                      />
                      {formErrors.province && (
                        <p className="text-xs text-[#D9381E]">{formErrors.province}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="checkout-district" className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                        Quận / Huyện *
                      </label>
                      <input
                        id="checkout-district"
                        name="district"
                        type="text"
                        value={district}
                        onChange={(e) => {
                          setDistrict(e.target.value)
                          if (formErrors.district) setFormErrors((p) => ({ ...p, district: undefined }))
                        }}
                        disabled={submitting}
                        placeholder="Quận 1"
                        className={`w-full px-3.5 py-2.5 text-sm bg-[#F8F8F5] text-[#111111] border rounded-none focus:outline-hidden focus:bg-white ${
                          formErrors.district ? 'border-[#D9381E]' : 'border-[#111111]'
                        }`}
                      />
                      {formErrors.district && (
                        <p className="text-xs text-[#D9381E]">{formErrors.district}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="checkout-ward" className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                        Phường / Xã *
                      </label>
                      <input
                        id="checkout-ward"
                        name="ward"
                        type="text"
                        value={ward}
                        onChange={(e) => {
                          setWard(e.target.value)
                          if (formErrors.ward) setFormErrors((p) => ({ ...p, ward: undefined }))
                        }}
                        disabled={submitting}
                        placeholder="Phường Bến Nghé"
                        className={`w-full px-3.5 py-2.5 text-sm bg-[#F8F8F5] text-[#111111] border rounded-none focus:outline-hidden focus:bg-white ${
                          formErrors.ward ? 'border-[#D9381E]' : 'border-[#111111]'
                        }`}
                      />
                      {formErrors.ward && (
                        <p className="text-xs text-[#D9381E]">{formErrors.ward}</p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="checkout-address" className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                      Địa chỉ chi tiết (số nhà, tên đường) *
                    </label>
                    <input
                      id="checkout-address"
                      name="addressLine"
                      type="text"
                      value={addressLine}
                      onChange={(e) => {
                        setAddressLine(e.target.value)
                        if (formErrors.addressLine) setFormErrors((p) => ({ ...p, addressLine: undefined }))
                      }}
                      disabled={submitting}
                      placeholder="123 Đường Lê Lợi"
                      className={`w-full px-3.5 py-2.5 text-sm bg-[#F8F8F5] text-[#111111] border rounded-none focus:outline-hidden focus:bg-white ${
                        formErrors.addressLine ? 'border-[#D9381E]' : 'border-[#111111]'
                      }`}
                    />
                    {formErrors.addressLine && (
                      <p className="text-xs text-[#D9381E]">{formErrors.addressLine}</p>
                    )}
                  </div>
                </div>
              </section>

              {/* Block 2: Payment Method */}
              <section className="bg-white border-[1.5px] border-[#111111]">
                <div className="px-6 py-3.5 border-b border-[#111111] bg-[#F0EFEA] font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#111111]">
                  02 / Phương thức thanh toán
                </div>

                <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label
                    htmlFor="pay-cod"
                    className={`border-[1.5px] p-4 cursor-pointer transition-colors block space-y-1.5 ${
                      paymentMethod === 'COD'
                        ? 'border-[#111111] bg-[#F0EFEA]'
                        : 'border-[#D4D1C7] bg-white hover:border-[#111111]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold uppercase text-[#111111]">
                        COD — Khi nhận hàng
                      </span>
                      <input
                        id="pay-cod"
                        name="paymentMethod"
                        type="radio"
                        value="COD"
                        checked={paymentMethod === 'COD'}
                        onChange={() => setPaymentMethod('COD')}
                        disabled={submitting}
                        className="accent-[#111111]"
                      />
                    </div>
                    <p className="text-xs text-[#555550] leading-relaxed">
                      Đơn hàng được xác nhận ngay và thanh toán tiền mặt khi nhận sách. Có thể tự hủy trước khi giao.
                    </p>
                  </label>

                  <label
                    htmlFor="pay-vnpay"
                    className={`border-[1.5px] p-4 cursor-pointer transition-colors block space-y-1.5 ${
                      paymentMethod === 'VNPAY'
                        ? 'border-[#111111] bg-[#F0EFEA]'
                        : 'border-[#D4D1C7] bg-white hover:border-[#111111]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold uppercase text-[#111111]">
                        VNPAY — Sandbox mô phỏng
                      </span>
                      <input
                        id="pay-vnpay"
                        name="paymentMethod"
                        type="radio"
                        value="VNPAY"
                        checked={paymentMethod === 'VNPAY'}
                        onChange={() => setPaymentMethod('VNPAY')}
                        disabled={submitting}
                        className="accent-[#111111]"
                      />
                    </div>
                    <p className="text-xs text-[#555550] leading-relaxed">
                      Tạo đơn chờ thanh toán và giữ tồn kho trong 15 phút để thực hiện bước mô phỏng thanh toán.
                    </p>
                  </label>
                </div>
              </section>
            </div>

            {/* Right Column: Order Summary */}
            <aside className="lg:col-span-5 xl:col-span-4 bg-white border-[1.5px] border-[#111111] sticky top-24">
              <div className="px-6 py-3.5 border-b border-[#111111] bg-[#F0EFEA] flex items-center justify-between font-mono text-xs font-bold uppercase tracking-[0.16em]">
                <span>03 / Đơn hàng</span>
                <span className="tabular-nums">{totalQuantity} cuốn</span>
              </div>

              <div className="p-6 space-y-5">
                <ul className="divide-y divide-[#D4D1C7] max-h-64 overflow-y-auto pr-1">
                  {items.map((item) => (
                    <li key={item.bookId} className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-[#111111] line-clamp-1">{item.title}</p>
                        <p className="font-mono text-[11px] text-[#555550] mt-0.5 tabular-nums">
                          {item.quantity} × {formatPriceVnd(item.unitPrice)}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-[#111111] shrink-0 tabular-nums">
                        {formatPriceVnd(item.lineTotal)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="pt-4 border-t border-[#D4D1C7] space-y-2.5 text-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-[#555550]">Tạm tính</span>
                    <span className="font-mono font-bold tabular-nums">{formatPriceVnd(subtotal)}</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-[#555550]">Phí vận chuyển</span>
                    {shippingLoading ? (
                      <span className="font-mono text-xs text-[#555550]">Đang tải...</span>
                    ) : shippingError || shippingFee === null ? (
                      <button
                        type="button"
                        onClick={() => void loadShippingFee()}
                        className="font-mono text-xs font-bold text-[#D9381E] underline cursor-pointer"
                      >
                        Lỗi tải — Thử lại
                      </button>
                    ) : (
                      <span className="font-mono font-bold tabular-nums">
                        {shippingFee === 0 ? 'Miễn phí (0 ₫)' : formatPriceVnd(shippingFee)}
                      </span>
                    )}
                  </div>

                  <div className="pt-3 border-t-[1.5px] border-[#111111] flex justify-between items-baseline">
                    <span className="font-mono text-xs font-bold uppercase tracking-wider">Tổng thanh toán</span>
                    <span className="font-mono text-xl font-bold text-[#D9381E] tabular-nums">
                      {totalAmount !== null ? formatPriceVnd(totalAmount) : '—'}
                    </span>
                  </div>
                </div>

                {shippingError && (
                  <p role="alert" className="text-xs text-[#D9381E] bg-[#FDF4F3] border border-[#D9381E] p-3">
                    {shippingError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || hasUnavailableItems || shippingLoading || shippingFee === null}
                  className="w-full py-3.5 px-6 bg-[#D9381E] hover:bg-[#111111] disabled:opacity-40 disabled:cursor-not-allowed text-white font-mono text-xs font-bold uppercase tracking-[0.14em] transition-colors cursor-pointer"
                >
                  {submitting
                    ? 'Đang tạo đơn hàng...'
                    : paymentMethod === 'VNPAY'
                      ? 'Tạo đơn & Chuyển thanh toán VNPAY'
                      : 'Xác nhận đặt hàng (COD)'}
                </button>
              </div>
            </aside>
          </form>
        )}
      </div>
    </main>
  )
}
