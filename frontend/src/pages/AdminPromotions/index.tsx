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
  const { user, status } = useAuth(),
    [rows, setRows] = useState<Promotion[]>([]),
    [form, setForm] = useState<PromotionInput>(initial),
    [id, setId] = useState<number | undefined>(),
    [open, setOpen] = useState(false),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false)
  const allowed = status === 'authenticated' && user?.role === 'Admin'
  const reload = async () => setRows(await getAdminPromotions())
  useEffect(() => {
    if (!allowed) return
    let active = true
    void getAdminPromotions()
      .then((data) => {
        if (active) setRows(data)
      })
      .catch((e) => {
        if (active) setMessage(String(e))
      })
    return () => {
      active = false
    }
  }, [allowed])
  if (status === 'loading')
    return <main className="bk-wrap bk-section">Đang tải…</main>
  if (!allowed)
    return (
      <main className="bk-wrap bk-section">
        <h1>Chỉ quản trị viên được quản lý ưu đãi</h1>
        <a href="#/login?redirect=%23%2Fadmin%2Fpromotions">Đăng nhập</a>
      </main>
    )
  function edit(p: Promotion) {
    const { id: pid, usedCount: _used, ...input } = p
    void _used
    setId(pid)
    setForm(input)
    setOpen(true)
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      await savePromotion(form, id)
      await reload()
      setOpen(false)
      setMessage('Đã lưu ưu đãi.')
    } catch (e) {
      setMessage(String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="bk-wrap bk-section">
      <h1>Quản lý mã ưu đãi</h1>
      <p>
        Tạo hoặc điều chỉnh điều kiện voucher. Mã đã dùng không xóa; có thể
        ngừng hoạt động.
      </p>
      <button
        className="bk-primary"
        onClick={() => {
          setForm(initial())
          setId(undefined)
          setOpen(true)
        }}
      >
        Thêm mã ưu đãi
      </button>
      {message && (
        <p role="status" className="bk-notice">
          {message}
        </p>
      )}
      <div className="bk-history-table">
        <table className="bk-table">
          <thead>
            <tr>
              <th>Mã</th>
              <th>Giảm giá</th>
              <th>Đơn tối thiểu</th>
              <th>Số lượt đã dùng</th>
              <th>Hiệu lực</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td>{p.code}</td>
                <td>
                  {p.discountType === 'PERCENT'
                    ? p.discountValue + '%'
                    : formatPriceVnd(p.discountValue)}
                </td>
                <td>{formatPriceVnd(p.minOrderAmount)}</td>
                <td>
                  {p.usedCount}/{p.usageLimit ?? '∞'}
                </td>
                <td>{new Date(p.endAt).toLocaleDateString('vi-VN')}</td>
                <td>{p.isActive ? 'Hoạt động' : 'Tạm dừng'}</td>
                <td>
                  <button className="bk-outline" onClick={() => edit(p)}>
                    Sửa
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && (
        <form className="bk-panel bk-form" onSubmit={submit}>
          <h2>{id ? 'Chỉnh sửa mã' : 'Tạo mã mới'}</h2>
          <label>
            Mã
            <input
              required
              maxLength={50}
              pattern="[A-Za-z0-9_-]+"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
          </label>
          <label>
            Loại giảm giá
            <select
              value={form.discountType}
              onChange={(e) =>
                setForm({
                  ...form,
                  discountType: e.target.value as DiscountType,
                })
              }
            >
              <option value="PERCENT">Phần trăm</option>
              <option value="FIXED">Số tiền cố định</option>
            </select>
          </label>
          <label>
            Giá trị giảm
            <input
              required
              type="number"
              min={1}
              max={form.discountType === 'PERCENT' ? 100 : undefined}
              value={form.discountValue}
              onChange={(e) =>
                setForm({ ...form, discountValue: Number(e.target.value) })
              }
            />
          </label>
          <label>
            Đơn tối thiểu
            <input
              required
              type="number"
              min={0}
              value={form.minOrderAmount}
              onChange={(e) =>
                setForm({ ...form, minOrderAmount: Number(e.target.value) })
              }
            />
          </label>
          <label>
            Bắt đầu
            <input
              required
              type="datetime-local"
              value={toLocal(form.startAt)}
              onChange={(e) => {
                if (e.target.value)
                  setForm({
                    ...form,
                    startAt: new Date(e.target.value).toISOString(),
                  })
              }}
            />
          </label>
          <label>
            Kết thúc
            <input
              required
              type="datetime-local"
              value={toLocal(form.endAt)}
              onChange={(e) => {
                if (e.target.value)
                  setForm({
                    ...form,
                    endAt: new Date(e.target.value).toISOString(),
                  })
              }}
            />
          </label>
          <label>
            Giới hạn lượt dùng (trống = không giới hạn)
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
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />{' '}
            Hoạt động
          </label>
          <div className="bk-tabs">
            <button className="bk-primary" disabled={busy}>
              Lưu
            </button>
            <button
              className="bk-outline"
              type="button"
              onClick={() => setOpen(false)}
            >
              Hủy
            </button>
          </div>
        </form>
      )}
    </main>
  )
}
