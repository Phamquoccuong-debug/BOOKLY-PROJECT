import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../../context/useAuth'
import { formatPriceVnd } from '../../services/bookService'
import { formatDateTimeVi } from '../../services/orderService'
import { getAdminShippingFee, updateShippingFee } from '../../services/settingsService'
import type { ShippingFeeDto } from '../../types/order'

const PRESET_FEES = [0, 15000, 25000, 30000] as const

export function AdminSettingsPage() {
  const { user, status: authStatus } = useAuth()
  const isStaffOrAdmin =
    authStatus === 'authenticated' && (user?.role === 'Admin' || user?.role === 'Staff')
  const isAdmin = authStatus === 'authenticated' && user?.role === 'Admin'

  const [setting, setSetting] = useState<ShippingFeeDto | null>(null)
  const [feeInput, setFeeInput] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const loadSetting = useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await getAdminShippingFee()
    if (res.ok) {
      setSetting(res.data)
      setFeeInput(String(res.data.shippingFee))
    } else {
      setError(res.message)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!isStaffOrAdmin) return
    let active = true
    void Promise.resolve().then(() => {
      if (active) void loadSetting()
    })
    return () => {
      active = false
    }
  }, [isStaffOrAdmin, loadSetting])

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!isAdmin || saving) return
    setFeedback(null)

    const trimmed = feeInput.trim()
    if (!trimmed || !/^\d+$/.test(trimmed)) {
      setFeedback({ type: 'error', text: 'Phí vận chuyển phải là số nguyên không âm (VND).' })
      return
    }

    const parsed = Number(trimmed)
    if (!Number.isSafeInteger(parsed) || parsed < 0) {
      setFeedback({ type: 'error', text: 'Giá trị phí vận chuyển vượt quá giới hạn hợp lệ.' })
      return
    }

    setSaving(true)
    try {
      const res = await updateShippingFee(parsed)
      if (res.ok) {
        setSetting(res.data)
        setFeeInput(String(res.data.shippingFee))
        setFeedback({
          type: 'success',
          text: `Đã cập nhật phí vận chuyển thành ${formatPriceVnd(res.data.shippingFee)}.`,
        })
      } else {
        setFeedback({ type: 'error', text: res.message })
      }
    } finally {
      setSaving(false)
    }
  }

  if (authStatus === 'loading') {
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-14">
        <div className="max-w-3xl mx-auto px-4">
          <div className="border border-[#D4D1C7] bg-white p-10 animate-pulse h-40" />
        </div>
      </main>
    )
  }

  if (!isStaffOrAdmin) {
    return (
      <main className="flex-1 w-full bg-[#F8F8F5] py-16">
        <div className="max-w-xl mx-auto px-4">
          <div className="border-[1.5px] border-[#111111] bg-white p-8 space-y-4">
            <p className="font-mono text-xs font-bold uppercase text-[#D9381E]">403 / QUẢN TRỊ</p>
            <h1 className="text-2xl font-black uppercase text-[#111111]">
              Không có quyền truy cập cấu hình
            </h1>
            <a
              href="#/discover"
              className="inline-block px-5 py-2.5 bg-[#111111] text-white font-mono text-xs font-bold uppercase"
            >
              Về trang chủ
            </a>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="flex-1 w-full bg-[#F8F8F5] py-10 sm:py-14">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="pb-5 border-b-[1.5px] border-[#111111] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#555550]">
              SETTINGS / CẤU HÌNH HỆ THỐNG
            </p>
            <h1 className="text-3xl font-black uppercase text-[#111111] tracking-tight">
              Phí vận chuyển
            </h1>
          </div>

          <a
            href="#/admin/orders"
            className="font-mono text-xs font-bold uppercase tracking-wider text-[#111111] hover:text-[#D9381E]"
          >
            &larr; Quản lý đơn hàng
          </a>
        </div>

        {loading ? (
          <div className="border border-[#D4D1C7] bg-white p-8 animate-pulse space-y-4">
            <div className="h-6 w-48 bg-[#E6E4DC]" />
            <div className="h-20 bg-[#ECEAE3]" />
          </div>
        ) : error ? (
          <div role="alert" className="border-[1.5px] border-[#D9381E] bg-white p-8 space-y-4">
            <p className="text-sm font-bold text-[#D9381E]">{error}</p>
            <button
              type="button"
              onClick={() => void loadSetting()}
              className="px-5 py-2.5 bg-[#111111] text-white font-mono text-xs font-bold uppercase cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        ) : setting ? (
          <section className="bg-white border-[1.5px] border-[#111111]">
            <div className="px-6 py-4 border-b border-[#111111] bg-[#F0EFEA] flex items-center justify-between font-mono text-xs">
              <span className="font-bold uppercase tracking-wider">{setting.key}</span>
              <span className="text-[#555550]">Cập nhật: {formatDateTimeVi(setting.updatedAt)}</span>
            </div>

            <div className="p-6 space-y-6">
              <div className="pb-5 border-b border-[#D4D1C7] flex flex-wrap items-baseline justify-between gap-4">
                <div>
                  <p className="font-mono text-[11px] uppercase text-[#555550]">Mức phí đang áp dụng</p>
                  <p className="text-xs text-[#555550] mt-1">
                    {setting.description || 'Phí vận chuyển cố định áp dụng cho các đơn hàng mới khi Checkout.'}
                  </p>
                </div>
                <span className="font-mono text-3xl font-bold text-[#111111] tabular-nums">
                  {formatPriceVnd(setting.shippingFee)}
                </span>
              </div>

              {feedback && (
                <div
                  role="status"
                  className={`border px-4 py-3 text-xs sm:text-sm font-medium ${
                    feedback.type === 'success'
                      ? 'bg-[#EEF5F1] border-[#1F4E3D] text-[#1F4E3D]'
                      : 'bg-[#FDF4F3] border-[#D9381E] text-[#D9381E]'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              {isAdmin ? (
                <form onSubmit={handleSave} noValidate className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="shipping-fee-input" className="block font-mono text-xs font-bold uppercase tracking-wider text-[#111111]">
                      Phí vận chuyển mới (VND, nhập 0 để miễn phí ship)
                    </label>
                    <input
                      id="shipping-fee-input"
                      name="shippingFee"
                      type="number"
                      min={0}
                      step={1000}
                      value={feeInput}
                      onChange={(e) => setFeeInput(e.target.value)}
                      disabled={saving}
                      className="w-full px-4 py-3 font-mono text-base font-bold bg-[#F8F8F5] text-[#111111] border-[1.5px] border-[#111111] rounded-none focus:outline-hidden focus:bg-white focus:border-[#D9381E]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] uppercase text-[#555550] mr-1">Chọn nhanh:</span>
                    {PRESET_FEES.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setFeeInput(String(preset))}
                        disabled={saving}
                        className="px-3 py-1.5 border border-[#D4D1C7] hover:border-[#111111] bg-white font-mono text-xs font-semibold cursor-pointer transition-colors"
                      >
                        {preset === 0 ? '0 ₫ (Miễn phí)' : formatPriceVnd(preset)}
                      </button>
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-3 bg-[#D9381E] hover:bg-[#111111] disabled:opacity-45 text-white font-mono text-xs font-bold uppercase tracking-[0.14em] transition-colors cursor-pointer"
                  >
                    {saving ? 'Đang lưu...' : 'Lưu cấu hình phí vận chuyển'}
                  </button>
                </form>
              ) : (
                <p className="text-xs text-[#555550] bg-[#F8F8F5] border border-[#D4D1C7] p-4">
                  Tài khoản <strong>Staff</strong> chỉ có quyền xem cấu hình. Chỉ tài khoản <strong>Admin</strong> mới được phép thay đổi phí vận chuyển.
                </p>
              )}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  )
}
