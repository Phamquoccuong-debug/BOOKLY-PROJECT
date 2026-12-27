import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../../context/useAuth'
import {
  getAdminPromotions,
  savePromotion,
  type Promotion,
  type PromotionInput,
  type DiscountType,
} from '../../services/promotionService'
import { formatPriceVnd } from '../../services/bookService'

const toLocal = (iso: string) => {
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
}

const initial = (): PromotionInput => ({
  code: '',
  discountType: 'PERCENT',
  discountValue: 10,
  minOrderAmount: 0,
  startAt: new Date().toISOString(),
  endAt: new Date(Date.now() + 86400000 * 7).toISOString(),
  usageLimit: null,
  isActive: true,
})

export function AdminPromotionsPage() {
  const { user, status } = useAuth()
  const [rows, setRows] = useState<Promotion[]>([])
  const [form, setForm] = useState<PromotionInput>(initial)
  const [id, setId] = useState<number | undefined>()
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  const allowed = status === 'authenticated' && user?.role === 'Admin'

  const reload = async () => setRows(await getAdminPromotions())

  useEffect(() => {
    if (!allowed) return
    let active = true
    void (async () => {
      await Promise.resolve()
      if (!active) return
      setLoading(true)
      try {
        const data = await getAdminPromotions()
        if (active) setRows(data)
      } catch (e) {
        if (active) {
          setMessage({
            type: 'error',
            text: e instanceof Error ? e.message : String(e),
          })
        }
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [allowed])

  if (status === 'loading') {
    return (
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <div className="max-w-6xl mx-auto rounded-xl border border-[#E8E1D8] bg-white p-10 animate-pulse h-40" />
      </main>
    )
  }

  if (!allowed) {
    return (
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <div className="max-w-xl mx-auto mt-8 rounded-xl border border-[#E8E1D8] bg-white p-8 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B83A2E]">
            Yêu cầu quyền quản trị
          </p>
          <h1 className="text-2xl font-bold text-[#1E1E1E]">
            Chỉ quản trị viên được quản lý mã ưu đãi
          </h1>
          <a
            className="inline-block px-5 py-2.5 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] text-white text-sm font-semibold"
            href="#/login?redirect=%23%2Fadmin%2Fpromotions"
          >
            Đăng nhập
          </a>
        </div>
      </main>
    )
  }

  function edit(p: Promotion) {
    const { id: pid, usedCount: _used, ...input } = p
    void _used
    setId(pid)
    setForm(input)
    setMessage(null)
    setOpen(true)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      await savePromotion(form, id)
      await reload()
      setOpen(false)
      setMessage({
        type: 'success',
        text: id ? 'Đã cập nhật mã ưu đãi.' : 'Đã tạo mã ưu đãi mới.',
      })
    } catch (e) {
      setMessage({
        type: 'error',
        text: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B83A2E]">
              Khuyến mãi &amp; Voucher
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1E1E1E] mt-1">
              Quản lý mã ưu đãi
            </h1>
            <p className="text-sm text-[#666666] mt-1">
              Tạo hoặc điều chỉnh điều kiện mã giảm giá. Mã đã sử dụng được bảo toàn lịch sử và có thể tạm dừng bất cứ lúc nào.
            </p>
          </div>
          <button
            type="button"
            className="px-5 py-2.5 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] text-white text-xs font-semibold cursor-pointer transition-colors"
            onClick={() => {
              setForm(initial())
              setId(undefined)
              setMessage(null)
              setOpen(true)
            }}
          >
            + Thêm mã ưu đãi
          </button>
        </div>

        {message && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium ${
              message.type === 'success'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                : 'bg-[#FFF0ED] border-[#F65D4E]/40 text-[#B83A2E]'
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="rounded-xl border border-[#E8E1D8] bg-white overflow-hidden shadow-xs">
          {loading ? (
            <div className="p-10 text-center text-sm text-[#666666]">
              Đang tải danh sách mã ưu đãi...
            </div>
          ) : rows.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#666666]">
              Chưa có mã ưu đãi nào. Nhấn &ldquo;+ Thêm mã ưu đãi&rdquo; để bắt đầu.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#FAF7F2] border-b border-[#E8E1D8] text-xs font-semibold uppercase text-[#666666]">
                    <th className="py-3.5 px-4">Mã ưu đãi</th>
                    <th className="py-3.5 px-4">Mức giảm</th>
                    <th className="py-3.5 px-4">Đơn tối thiểu</th>
                    <th className="py-3.5 px-4">Lượt sử dụng</th>
                    <th className="py-3.5 px-4">Hết hạn</th>
                    <th className="py-3.5 px-4">Trạng thái</th>
                    <th className="py-3.5 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E1D8]">
                  {rows.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAF7F2]/60 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-[#1E1E1E]">
                        {p.code}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#B83A2E]">
                        {p.discountType === 'PERCENT'
                          ? `${p.discountValue}%`
                          : formatPriceVnd(p.discountValue)}
                      </td>
                      <td className="py-3.5 px-4 tabular-nums text-[#374151]">
                        {formatPriceVnd(p.minOrderAmount)}
                      </td>
                      <td className="py-3.5 px-4 tabular-nums text-[#374151]">
                        {p.usedCount} / {p.usageLimit ?? '∞'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#666666]">
                        {new Date(p.endAt).toLocaleDateString('vi-VN')}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            p.isActive
                              ? 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]'
                              : 'bg-[#F3F4F6] text-[#666666] border-[#E5E7EB]'
                          }`}
                        >
                          {p.isActive ? 'Hoạt động' : 'Tạm dừng'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          className="px-3 py-1.5 rounded-lg border border-[#E8E1D8] bg-white hover:border-[#F65D4E] hover:text-[#B83A2E] text-xs font-semibold text-[#1E1E1E] cursor-pointer"
                          onClick={() => edit(p)}
                        >
                          Sửa
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="promo-modal-title"
        >
          <div className="w-full max-w-xl bg-white rounded-xl border border-[#E8E1D8] p-6 space-y-5 shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E8E1D8] pb-3">
              <h2 id="promo-modal-title" className="text-lg font-bold text-[#1E1E1E]">
                {id ? 'Chỉnh sửa mã ưu đãi' : 'Tạo mã ưu đãi mới'}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={busy}
                aria-label="Đóng"
                className="text-sm font-bold text-[#666666] hover:text-[#1E1E1E] px-1.5 py-0.5 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={submit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1E1E1E]">
                    Mã voucher <span className="text-[#F65D4E]">*</span>
                  </label>
                  <input
                    required
                    maxLength={50}
                    pattern="[A-Za-z0-9_-]+"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="VD: BOOK20"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E8E1D8] text-sm font-mono text-[#1E1E1E] focus:bg-white focus:border-[#F65D4E] focus:outline-hidden"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1E1E1E]">
                    Loại giảm giá
                  </label>
                  <select
                    value={form.discountType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        discountType: e.target.value as DiscountType,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E8E1D8] text-sm text-[#1E1E1E]"
                  >
                    <option value="PERCENT">Phần trăm (%)</option>
                    <option value="FIXED">Số tiền cố định (VND)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1E1E1E]">
                    Giá trị giảm <span className="text-[#F65D4E]">*</span>
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={form.discountType === 'PERCENT' ? 100 : undefined}
                    value={form.discountValue}
                    onChange={(e) =>
                      setForm({ ...form, discountValue: Number(e.target.value) })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E8E1D8] text-sm text-[#1E1E1E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1E1E1E]">
                    Đơn tối thiểu (VND)
                  </label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={form.minOrderAmount}
                    onChange={(e) =>
                      setForm({ ...form, minOrderAmount: Number(e.target.value) })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E8E1D8] text-sm text-[#1E1E1E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1E1E1E]">
                    Giới hạn lượt dùng (trống = ∞)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.usageLimit ?? ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        usageLimit: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E8E1D8] text-sm text-[#1E1E1E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1E1E1E]">
                    Thời gian bắt đầu
                  </label>
                  <input
                    required
                    type="datetime-local"
                    value={toLocal(form.startAt)}
                    onChange={(e) => {
                      if (e.target.value) {
                        setForm({
                          ...form,
                          startAt: new Date(e.target.value).toISOString(),
                        })
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E8E1D8] text-sm text-[#1E1E1E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#1E1E1E]">
                    Thời gian kết thúc
                  </label>
                  <input
                    required
                    type="datetime-local"
                    value={toLocal(form.endAt)}
                    onChange={(e) => {
                      if (e.target.value) {
                        setForm({
                          ...form,
                          endAt: new Date(e.target.value).toISOString(),
                        })
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E8E1D8] text-sm text-[#1E1E1E]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E1E1E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                      className="accent-[#F65D4E]"
                    />
                    Kích hoạt mã ưu đãi ngay
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  disabled={busy}
                  className="px-4 py-2.5 rounded-xl border border-[#E8E1D8] bg-white text-xs font-semibold text-[#1E1E1E] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2.5 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {busy ? 'Đang lưu...' : 'Lưu mã ưu đãi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  )
}
