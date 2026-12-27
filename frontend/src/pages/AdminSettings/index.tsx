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
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <div className="max-w-3xl mx-auto">
          <div className="rounded-xl border border-[#E8E1D8] bg-white p-10 animate-pulse h-40" />
        </div>
      </main>
    )
  }

  if (!isStaffOrAdmin) {
    return (
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <div className="max-w-xl mx-auto mt-8 rounded-xl border border-[#E8E1D8] bg-white p-8 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B83A2E]">
            Yêu cầu quyền quản trị
          </p>
          <h1 className="text-2xl font-bold text-[#1E1E1E]">
            Không có quyền truy cập cấu hình
          </h1>
          <a
            href="#/login?redirect=%23%2Fadmin%2Fsettings"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] text-white text-sm font-semibold"
          >
            Đăng nhập tài khoản quản trị
          </a>
        </div>
      </main>
    )
  }

  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B83A2E]">
              Cấu hình hệ thống
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1E1E1E]">
              Phí vận chuyển
            </h1>
            <p className="text-sm text-[#666666]">
              Mức phí giao hàng áp dụng tự động cho toàn bộ đơn đặt hàng mới.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="rounded-xl border border-[#E8E1D8] bg-white p-8 animate-pulse space-y-4">
            <div className="h-6 w-48 bg-[#F6EDE0] rounded" />
            <div className="h-20 bg-[#FAF7F2] rounded" />
          </div>
        ) : error ? (
          <div role="alert" className="rounded-xl border border-[#F65D4E]/40 bg-[#FFF0ED] p-6 space-y-4">
            <p className="text-sm font-semibold text-[#B83A2E]">{error}</p>
            <button
              type="button"
              onClick={() => void loadSetting()}
              className="px-5 py-2.5 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] text-white text-xs font-semibold cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        ) : setting ? (
          <section className="rounded-xl bg-white border border-[#E8E1D8] overflow-hidden shadow-xs">
            <div className="px-6 py-4 border-b border-[#E8E1D8] bg-[#FAF7F2] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono font-semibold text-[#B83A2E]">{setting.key}</span>
              <span className="text-[#666666]">Cập nhật: {formatDateTimeVi(setting.updatedAt)}</span>
            </div>

            <div className="p-6 space-y-6">
              <div className="pb-5 border-b border-[#E8E1D8] flex flex-wrap items-baseline justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#666666]">
                    Mức phí đang áp dụng
                  </p>
                  <p className="text-xs text-[#666666] mt-1">
                    {setting.description || 'Phí vận chuyển cố định áp dụng cho các đơn hàng mới khi thanh toán.'}
                  </p>
                </div>
                <span className="text-3xl font-bold text-[#F65D4E] tabular-nums">
                  {formatPriceVnd(setting.shippingFee)}
                </span>
              </div>

              {feedback && (
                <div
                  role="status"
                  className={`rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium ${
                    feedback.type === 'success'
                      ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                      : 'bg-[#FFF0ED] border-[#F65D4E]/40 text-[#B83A2E]'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              {isAdmin ? (
                <form onSubmit={handleSave} noValidate className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="shipping-fee-input"
                      className="block text-xs font-semibold text-[#1E1E1E]"
                    >
                      Phí vận chuyển mới (VND, nhập 0 để miễn phí giao hàng)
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
                      className="w-full px-4 py-3 text-base font-bold bg-[#FAF7F2] text-[#1E1E1E] border border-[#E8E1D8] rounded-xl focus:outline-hidden focus:bg-white focus:border-[#F65D4E]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-[#666666] mr-1">Chọn nhanh:</span>
                    {PRESET_FEES.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setFeeInput(String(preset))}
                        disabled={saving}
                        className="px-3 py-1.5 rounded-lg border border-[#E8E1D8] hover:border-[#F65D4E] hover:text-[#B83A2E] bg-[#FAF7F2] text-xs font-semibold text-[#1E1E1E] cursor-pointer transition-colors"
                      >
                        {preset === 0 ? '0 ₫ (Miễn phí)' : formatPriceVnd(preset)}
                      </button>
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-3 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] disabled:opacity-45 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {saving ? 'Đang lưu...' : 'Lưu cấu hình phí vận chuyển'}
                  </button>
                </form>
              ) : (
                <p className="text-xs text-[#666666] bg-[#FAF7F2] border border-[#E8E1D8] rounded-xl p-4">
                  Tài khoản <strong>Nhân viên (Staff)</strong> chỉ có quyền xem cấu hình. Chỉ{' '}
                  <strong>Quản trị viên (Admin)</strong> mới được phép cập nhật phí vận chuyển.
                </p>
              )}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  )
}
