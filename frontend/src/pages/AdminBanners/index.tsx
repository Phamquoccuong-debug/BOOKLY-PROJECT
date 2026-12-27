import { useEffect, useState, type FormEvent } from 'react'
import { resolveMediaUrl } from '../../config/api'
import { useAuth } from '../../context/useAuth'
import {
  createHeroBanner,
  deleteHeroBanner,
  getAdminBanners,
  toggleHeroBannerStatus,
  updateHeroBanner,
  type HeroBanner,
  type SaveHeroBannerInput,
} from '../../services/bannerService'
import { uploadImage } from '../../services/uploadService'

const createEmptyForm = (nextOrder = 0): SaveHeroBannerInput => ({
  eyebrow: 'BIÊN TẬP VIÊN LỰA CHỌN',
  title: '',
  subtitle: 'Tìm cuốn sách tiếp theo cho hành trình của bạn.',
  imageUrl: '',
  ctaLabel: 'Mua ngay',
  ctaLink: '#/books',
  displayOrder: nextOrder,
  isActive: true,
})

export function AdminBannersPage() {
  const { user, status } = useAuth()
  const isAdmin = status === 'authenticated' && user?.role === 'Admin'

  const [banners, setBanners] = useState<HeroBanner[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<SaveHeroBannerInput>(() => createEmptyForm(0))
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<HeroBanner | null>(null)

  const reload = async () => {
    const data = await getAdminBanners()
    setBanners(data)
  }

  useEffect(() => {
    if (!isAdmin) return
    let active = true
    void (async () => {
      await Promise.resolve()
      if (!active) return
      setLoading(true)
      try {
        const data = await getAdminBanners()
        if (active) setBanners(data)
      } catch (e) {
        if (active) {
          setMessage({
            type: 'error',
            text: e instanceof Error ? e.message : 'Không thể tải danh sách banner.',
          })
        }
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [isAdmin])

  if (status === 'loading') {
    return <main className="bk-wrap bk-section">Đang tải…</main>
  }

  if (!isAdmin) {
    return (
      <main className="bk-wrap bk-section">
        <h1>Chỉ quản trị viên được quản lý banner trang chủ</h1>
        <a
          className="bk-primary"
          href="#/login?redirect=%23%2Fadmin%2Fbanners"
        >
          Đăng nhập
        </a>
      </main>
    )
  }

  const openCreate = () => {
    setEditingId(null)
    setForm(createEmptyForm(banners.length + 1))
    setMessage(null)
    setModalOpen(true)
  }

  const openEdit = (banner: HeroBanner) => {
    setEditingId(banner.id)
    setForm({
      eyebrow: banner.eyebrow ?? '',
      title: banner.title,
      subtitle: banner.subtitle ?? '',
      imageUrl: banner.imageUrl,
      ctaLabel: banner.ctaLabel ?? '',
      ctaLink: banner.ctaLink ?? '',
      displayOrder: banner.displayOrder,
      isActive: banner.isActive,
    })
    setMessage(null)
    setModalOpen(true)
  }

  const handleUploadImage = async (file: File | null) => {
    if (!file) return
    setUploading(true)
    setMessage(null)
    try {
      const result = await uploadImage(file, 'banners')
      setForm((prev) => ({ ...prev, imageUrl: result.url }))
      setMessage({
        type: 'success',
        text: `Đã tải ảnh banner lên thành công (${result.provider}).`,
      })
    } catch (e) {
      setMessage({
        type: 'error',
        text: e instanceof Error ? e.message : 'Không thể tải ảnh banner lên.',
      })
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.title.trim()) {
      setMessage({ type: 'error', text: 'Vui lòng nhập tiêu đề banner.' })
      return
    }
    if (!form.imageUrl.trim()) {
      setMessage({
        type: 'error',
        text: 'Vui lòng tải ảnh banner lên hoặc nhập đường dẫn ảnh.',
      })
      return
    }

    setSaving(true)
    setMessage(null)
    const payload: SaveHeroBannerInput = {
      eyebrow: form.eyebrow?.trim() || null,
      title: form.title.trim(),
      subtitle: form.subtitle?.trim() || null,
      imageUrl: form.imageUrl.trim(),
      ctaLabel: form.ctaLabel?.trim() || null,
      ctaLink: form.ctaLink?.trim() || null,
      displayOrder: Number.isFinite(form.displayOrder) ? form.displayOrder : 0,
      isActive: form.isActive,
    }

    try {
      if (editingId) {
        await updateHeroBanner(editingId, payload)
        setMessage({ type: 'success', text: 'Đã cập nhật banner trang chủ.' })
      } else {
        await createHeroBanner(payload)
        setMessage({ type: 'success', text: 'Đã thêm banner trang chủ mới.' })
      }
      await reload()
      setModalOpen(false)
    } catch (e) {
      setMessage({
        type: 'error',
        text: e instanceof Error ? e.message : 'Không thể lưu banner.',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (banner: HeroBanner) => {
    setBusyId(banner.id)
    setMessage(null)
    try {
      await toggleHeroBannerStatus(banner.id, !banner.isActive)
      await reload()
      setMessage({
        type: 'success',
        text: !banner.isActive
          ? `Đã bật hiển thị banner "${banner.title}".`
          : `Đã ẩn banner "${banner.title}".`,
      })
    } catch (e) {
      setMessage({
        type: 'error',
        text:
          e instanceof Error ? e.message : 'Không thể đổi trạng thái banner.',
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (banner: HeroBanner) => {
    setBusyId(banner.id)
    setMessage(null)
    try {
      await deleteHeroBanner(banner.id)
      await reload()
      setConfirmDelete(null)
      setMessage({
        type: 'success',
        text: `Đã xóa banner "${banner.title}".`,
      })
    } catch (e) {
      setMessage({
        type: 'error',
        text: e instanceof Error ? e.message : 'Không thể xóa banner.',
      })
    } finally {
      setBusyId(null)
    }
  }

  const activeCount = banners.filter((b) => b.isActive).length

  return (
    <main className="flex-1 bg-[#FAF6EE] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#B63A2E]">
              Quản trị nội dung trang chủ
            </p>
            <h1 className="text-2xl sm:text-3xl font-black text-[#25272B] mt-1">
              Quản lý Banner Hero
            </h1>
            <p className="text-sm text-[#25272B]/70 mt-1">
              Thay đổi ảnh sách nổi bật, tiêu đề và nút điều hướng ở thanh trượt
              đầu trang chủ. Khi không có banner nào bật, hệ thống tự dùng 3
              banner mặc định.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="px-5 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs font-bold cursor-pointer"
          >
            + Thêm banner mới
          </button>
        </div>

        <div className="rounded-2xl border border-[#E8DFC9] bg-[#FFFDF9] px-4 py-3 text-xs text-[#25272B]/80 flex flex-wrap items-center justify-between gap-2">
          <span>
            Tổng số slide: <strong>{banners.length}</strong> • Đang hiển thị:{' '}
            <strong>{activeCount}</strong>
          </span>
          <a href="#/" className="font-bold text-[#3457E5] hover:underline">
            Xem thử trên trang chủ →
          </a>
        </div>

        {message && (
          <div
            role="status"
            className={`rounded-2xl border px-4 py-3 text-xs font-semibold ${
              message.type === 'success'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                : 'bg-[#F4775B]/15 border-[#F4775B]/35 text-[#C0421F]'
            }`}
          >
            {message.text}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-[#E8DFC9] bg-white p-10 text-center text-sm text-[#25272B]/65">
            Đang tải danh sách banner...
          </div>
        ) : banners.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D8CBB2] bg-[#FFFDF9] p-10 text-center space-y-3">
            <p className="text-base font-bold text-[#25272B]">
              Chưa có banner tùy chỉnh nào
            </p>
            <p className="text-sm text-[#25272B]/70 max-w-lg mx-auto">
              Trang chủ hiện đang hiển thị 3 slide mặc định. Nhấn nút bên dưới
              để tải ảnh sách nổi bật của riêng bạn lên banner.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="px-5 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs font-bold cursor-pointer"
            >
              + Tạo banner đầu tiên
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {banners.map((banner) => (
              <article
                key={banner.id}
                className="rounded-2xl border border-[#E8DFC9] bg-[#FFFDF9] overflow-hidden flex flex-col"
              >
                <div className="bg-[#FAF2E7] border-b border-[#E8DFC9] p-4 flex items-center justify-between gap-4 min-h-[160px]">
                  <div className="space-y-1 min-w-0">
                    {banner.eyebrow && (
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#B63A2E]">
                        {banner.eyebrow}
                      </p>
                    )}
                    <h2 className="text-base font-black text-[#25272B] whitespace-pre-line line-clamp-2">
                      {banner.title}
                    </h2>
                    {banner.subtitle && (
                      <p className="text-xs text-[#25272B]/70 line-clamp-2">
                        {banner.subtitle}
                      </p>
                    )}
                  </div>
                  <img
                    src={resolveMediaUrl(banner.imageUrl)}
                    alt={banner.title}
                    className="h-28 w-28 object-contain shrink-0 bg-white/70 border border-[#E8DFC9] p-1"
                  />
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#25272B]/70">
                    <span>
                      Thứ tự: <strong>#{banner.displayOrder}</strong> • Nút:{' '}
                      <strong>{banner.ctaLabel || 'Mua ngay'}</strong> (
                      <code className="text-[11px]">
                        {banner.ctaLink || '#/books'}
                      </code>
                      )
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        banner.isActive
                          ? 'bg-[#B9DDCC]/40 text-[#1B4332] border-[#2D6A4F]/25'
                          : 'bg-slate-100 text-[#25272B]/60 border-[#E8DFC9]'
                      }`}
                    >
                      {banner.isActive ? 'Đang bật' : 'Đang ẩn'}
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(banner)}
                      disabled={busyId === banner.id}
                      className="px-3 py-1.5 rounded-lg border border-[#E8DFC9] bg-white hover:border-[#3457E5] text-xs font-bold text-[#25272B] cursor-pointer"
                    >
                      Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggle(banner)}
                      disabled={busyId === banner.id}
                      className="px-3 py-1.5 rounded-lg border border-[#E8DFC9] bg-white hover:border-[#3457E5] text-xs font-bold text-[#25272B] cursor-pointer"
                    >
                      {banner.isActive ? 'Ẩn' : 'Bật'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(banner)}
                      disabled={busyId === banner.id}
                      className="px-3 py-1.5 rounded-lg border border-[#F4775B]/35 bg-[#F4775B]/10 text-xs font-bold text-[#C0421F] cursor-pointer"
                    >
                      Xóa
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* CREATE / EDIT BANNER MODAL */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="banner-modal-title"
        >
          <div className="w-full max-w-2xl bg-[#FFFDF9] rounded-3xl border border-[#E8DFC9] p-6 sm:p-7 space-y-5 shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2
                id="banner-modal-title"
                className="text-xl font-black text-[#25272B]"
              >
                {editingId ? 'Chỉnh sửa banner' : 'Thêm banner trang chủ mới'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                aria-label="Đóng"
                className="p-1.5 rounded-lg text-[#25272B]/60 hover:text-[#25272B] cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase text-[#25272B]/80">
                    Nhãn phụ (Eyebrow)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={form.eyebrow ?? ''}
                    onChange={(e) =>
                      setForm({ ...form, eyebrow: e.target.value })
                    }
                    placeholder="VD: SÁCH NỔI BẬT THÁNG NÀY"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase text-[#25272B]/80">
                    Thứ tự hiển thị
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={form.displayOrder}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        displayOrder: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B]"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-xs font-bold uppercase text-[#25272B]/80">
                    Tiêu đề chính <span className="text-[#F4775B]">*</span>
                  </label>
                  <textarea
                    rows={2}
                    required
                    maxLength={200}
                    value={form.title}
                    onChange={(e) =>
                      setForm({ ...form, title: e.target.value })
                    }
                    placeholder="VD: Top 10 Sách Hay&#10;Nhất Để Bắt Đầu Năm Mới"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B]"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-xs font-bold uppercase text-[#25272B]/80">
                    Mô tả ngắn
                  </label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={form.subtitle ?? ''}
                    onChange={(e) =>
                      setForm({ ...form, subtitle: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B]"
                  />
                </div>

                <div className="sm:col-span-2 space-y-2">
                  <label className="block text-xs font-bold uppercase text-[#25272B]/80">
                    Ảnh Banner <span className="text-[#F4775B]">*</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      required
                      maxLength={1000}
                      value={form.imageUrl}
                      onChange={(e) =>
                        setForm({ ...form, imageUrl: e.target.value })
                      }
                      placeholder="Tải ảnh lên hoặc dán đường dẫn ảnh..."
                      className="flex-1 min-w-[220px] px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B]"
                    />
                    <label className="px-4 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs font-bold cursor-pointer shrink-0">
                      {uploading ? 'Đang tải lên...' : 'Tải ảnh lên'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        disabled={uploading || saving}
                        onChange={(e) => {
                          const selected = e.target.files?.[0] ?? null
                          e.target.value = ''
                          void handleUploadImage(selected)
                        }}
                      />
                    </label>
                  </div>
                  {form.imageUrl && (
                    <div className="rounded-xl border border-[#E8DFC9] bg-[#FAF2E7] p-3 flex justify-center">
                      <img
                        src={resolveMediaUrl(form.imageUrl)}
                        alt="Xem trước ảnh banner"
                        className="max-h-40 w-auto object-contain"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase text-[#25272B]/80">
                    Nhãn nút hành động (CTA)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={form.ctaLabel ?? ''}
                    onChange={(e) =>
                      setForm({ ...form, ctaLabel: e.target.value })
                    }
                    placeholder="Mua ngay"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase text-[#25272B]/80">
                    Đường dẫn khi nhấn nút
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    value={form.ctaLink ?? ''}
                    onChange={(e) =>
                      setForm({ ...form, ctaLink: e.target.value })
                    }
                    placeholder="#/books hoặc #/books/1"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-[#25272B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) =>
                        setForm({ ...form, isActive: e.target.checked })
                      }
                    />
                    Hiển thị banner này trên trang chủ
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                  className="px-4 py-2.5 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold text-[#25272B] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="px-5 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Đang lưu...' : editingId ? 'Lưu thay đổi' : 'Tạo banner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRM MODAL */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-banner-title"
        >
          <div className="w-full max-w-md bg-[#FFFDF9] rounded-3xl border border-[#E8DFC9] p-6 space-y-5 shadow-xl">
            <div className="space-y-2">
              <h2
                id="delete-banner-title"
                className="text-lg font-black text-[#25272B]"
              >
                Xác nhận xóa banner
              </h2>
              <p className="text-sm text-[#25272B]/75">
                Bạn có chắc chắn muốn xóa banner{' '}
                <strong>&ldquo;{confirmDelete.title}&rdquo;</strong> không?
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                disabled={busyId === confirmDelete.id}
                className="px-4 py-2 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold text-[#25272B] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(confirmDelete)}
                disabled={busyId === confirmDelete.id}
                className="px-5 py-2 rounded-xl bg-[#C0421F] hover:bg-[#A03417] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {busyId === confirmDelete.id ? 'Đang xóa...' : 'Xóa banner'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
