import { useState, useEffect, useCallback, type FormEvent } from 'react'
import { useAuth } from '../../context/useAuth'
import {
  getAllCategoriesForAdmin,
  createCategory,
  updateCategory,
  updateCategoryStatus,
} from '../../services/categoryService'
import type { CategoryManagement } from '../../types/category'

type ModalMode =
  | { type: 'closed' }
  | { type: 'create' }
  | { type: 'edit'; category: CategoryManagement }

interface FeedbackBanner {
  type: 'success' | 'error'
  message: string
}

function formatDate(isoString: string): string {
  try {
    const date = new Date(isoString)
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date)
  } catch {
    return isoString
  }
}

export function AdminCategoriesPage() {
  const { user, status: authStatus } = useAuth()

  const [categories, setCategories] = useState<CategoryManagement[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null)

  // Modal Create / Edit state
  const [modalMode, setModalMode] = useState<ModalMode>({ type: 'closed' })
  const [formName, setFormName] = useState('')
  const [formSlug, setFormSlug] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Confirm Deactivate modal state
  const [confirmDeactivate, setConfirmDeactivate] = useState<CategoryManagement | null>(null)
  const [togglingId, setTogglingId] = useState<number | null>(null)

  const isAdmin = authStatus === 'authenticated' && user?.role === 'Admin'

  const fetchCategories = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    const res = await getAllCategoriesForAdmin()
    if (res.ok) {
      setCategories(res.data)
    } else {
      if (res.code === 'unauthorized') {
        window.location.hash = '#/login'
        return
      }
      setLoadError(res.message)
    }
    setLoading(false)
  }, [])

  // Redirect unauthenticated users to Login
  useEffect(() => {
    if (authStatus === 'unauthenticated') {
      window.location.hash = '#/login'
    }
  }, [authStatus])

  // Load categories only when verified as Admin
  useEffect(() => {
    if (!isAdmin) return

    let isMounted = true
    async function init() {
      setLoading(true)
      setLoadError(null)
      const res = await getAllCategoriesForAdmin()
      if (!isMounted) return
      if (res.ok) {
        setCategories(res.data)
      } else {
        if (res.code === 'unauthorized') {
          window.location.hash = '#/login'
          return
        }
        setLoadError(res.message)
      }
      setLoading(false)
    }

    init()
    return () => {
      isMounted = false
    }
  }, [isAdmin])

  const openCreateModal = () => {
    setFormName('')
    setFormSlug('')
    setFormError(null)
    setModalMode({ type: 'create' })
  }

  const openEditModal = (category: CategoryManagement) => {
    setFormName(category.name)
    setFormSlug(category.slug)
    setFormError(null)
    setModalMode({ type: 'edit', category })
  }

  const closeModal = () => {
    if (submitting) return
    setModalMode({ type: 'closed' })
    setFormError(null)
  }

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)

    const trimmedName = formName.trim()
    const trimmedSlug = formSlug.trim()

    if (!trimmedName) {
      setFormError('Tên danh mục là bắt buộc.')
      return
    }
    if (trimmedName.length > 150) {
      setFormError('Tên danh mục tối đa 150 ký tự.')
      return
    }
    if (modalMode.type === 'edit' && !trimmedSlug) {
      setFormError('Slug là bắt buộc khi cập nhật danh mục.')
      return
    }
    if (trimmedSlug.length > 180) {
      setFormError('Slug tối đa 180 ký tự.')
      return
    }

    setSubmitting(true)
    try {
      if (modalMode.type === 'create') {
        const res = await createCategory({
          name: trimmedName,
          slug: trimmedSlug ? trimmedSlug : null,
        })
        if (res.ok) {
          setModalMode({ type: 'closed' })
          setFeedback({
            type: 'success',
            message: `Đã tạo danh mục "${res.data.name}" thành công (slug: ${res.data.slug}).`,
          })
          await fetchCategories()
        } else {
          if (res.code === 'unauthorized') {
            window.location.hash = '#/login'
            return
          }
          setFormError(res.message)
        }
      } else if (modalMode.type === 'edit') {
        const res = await updateCategory(modalMode.category.id, {
          name: trimmedName,
          slug: trimmedSlug,
        })
        if (res.ok) {
          setModalMode({ type: 'closed' })
          setFeedback({
            type: 'success',
            message: `Đã cập nhật danh mục "${res.data.name}" thành công.`,
          })
          await fetchCategories()
        } else {
          if (res.code === 'unauthorized') {
            window.location.hash = '#/login'
            return
          }
          setFormError(res.message)
        }
      }
    } finally {
      setSubmitting(false)
    }
  }

  const executeStatusToggle = async (category: CategoryManagement, nextActive: boolean) => {
    setTogglingId(category.id)
    setFeedback(null)
    try {
      const res = await updateCategoryStatus(category.id, { isActive: nextActive })
      if (res.ok) {
        setCategories((prev) =>
          prev.map((c) => (c.id === category.id ? res.data : c)),
        )
        setFeedback({
          type: 'success',
          message: nextActive
            ? `Đã kích hoạt lại danh mục "${res.data.name}".`
            : `Đã tắt hiển thị danh mục "${res.data.name}".`,
        })
      } else {
        if (res.code === 'unauthorized') {
          window.location.hash = '#/login'
          return
        }
        setFeedback({
          type: 'error',
          message: res.message,
        })
      }
    } finally {
      setTogglingId(null)
      setConfirmDeactivate(null)
    }
  }

  const handleToggleClick = (category: CategoryManagement) => {
    if (category.isActive) {
      // Require confirmation before deactivating a category
      setConfirmDeactivate(category)
    } else {
      void executeStatusToggle(category, true)
    }
  }

  // 1. Auth Loading State
  if (authStatus === 'loading' || authStatus === 'unauthenticated') {
    return (
      <main className="flex-1 w-full bg-[#FFF8EF] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] p-10 text-center space-y-3 animate-pulse">
            <div className="h-6 w-48 mx-auto rounded bg-[#E8DFC9]/60" />
            <div className="h-4 w-72 mx-auto rounded bg-[#E8DFC9]/40" />
          </div>
        </div>
      </main>
    )
  }

  // 2. Auth Error State
  if (authStatus === 'error') {
    return (
      <main className="flex-1 w-full bg-[#FFF8EF] py-16">
        <div className="max-w-xl mx-auto px-4">
          <div className="bg-[#FFFDF9] rounded-2xl border border-[#F4775B]/40 p-8 text-center space-y-4">
            <h1 className="text-xl font-black text-[#25272B]">
              Không thể xác minh phiên đăng nhập
            </h1>
            <p className="text-sm text-[#25272B]/70">
              Vui lòng kiểm tra kết nối tới máy chủ backend và tải lại trang.
            </p>
            <a
              href="#/discover"
              className="inline-flex items-center px-5 py-2.5 rounded-xl bg-[#3457E5] text-white text-xs font-bold"
            >
              Về trang chủ
            </a>
          </div>
        </div>
      </main>
    )
  }

  // 3. Forbidden State (Customer / Staff)
  if (!isAdmin) {
    return (
      <main className="flex-1 w-full bg-[#FFF8EF] py-16 sm:py-24">
        <div className="max-w-xl mx-auto px-4">
          <div className="bg-[#FFFDF9] rounded-3xl border border-[#F4775B]/35 p-8 sm:p-10 text-center space-y-5 shadow-xs">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#F4775B]/10 border border-[#F4775B]/25 flex items-center justify-center text-[#C0421F]">
              <svg
                className="w-8 h-8"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-widest text-[#F4775B]">
                403 • ACCESS DENIED
              </p>
              <h1 className="text-2xl sm:text-3xl font-black text-[#25272B]">
                Không đủ quyền truy cập
              </h1>
              <p className="text-sm text-[#25272B]/70 leading-relaxed">
                Trang quản trị danh mục chỉ dành cho tài khoản có vai trò{' '}
                <span className="font-bold text-[#7C3AED]">Admin</span>. Tài khoản hiện tại của
                bạn ({user?.role}) không được phép thực hiện thao tác này.
              </p>
            </div>
            <div className="pt-2">
              <a
                href="#/discover"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-sm font-bold transition-colors"
              >
                Quay về trang chủ
              </a>
            </div>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="flex-1 w-full bg-[#FFF8EF] py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
        {/* HEADER ROW */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#7C3AED]/10 border border-[#7C3AED]/20">
              <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" aria-hidden="true" />
              <span className="text-xs font-bold tracking-widest text-[#7C3AED] uppercase">
                ADMIN PORTAL • QUẢN TRỊ DANH MỤC
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#25272B] tracking-tight">
              Quản lý danh mục sách
            </h1>
            <p className="text-sm text-[#25272B]/70">
              Xem, tạo mới, chỉnh sửa tên/slug và bật hoặc tắt trạng thái hiển thị trên cửa hàng.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={fetchCategories}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl border border-[#E8DFC9] bg-white hover:border-[#3457E5] text-xs sm:text-sm font-semibold text-[#25272B] transition-colors disabled:opacity-50 cursor-pointer"
            >
              Làm mới
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer"
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              <span>Tạo danh mục</span>
            </button>
          </div>
        </div>

        {/* FEEDBACK BANNER */}
        {feedback && (
          <div
            role="status"
            className={`rounded-2xl border px-4 py-3.5 text-sm font-semibold flex items-center justify-between gap-3 ${
              feedback.type === 'success'
                ? 'bg-[#B9DDCC]/35 border-[#2D6A4F]/30 text-[#1B4332]'
                : 'bg-[#F4775B]/15 border-[#F4775B]/35 text-[#C0421F]'
            }`}
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs font-bold px-2 py-1 rounded hover:bg-black/5 cursor-pointer"
              aria-label="Đóng thông báo"
            >
              ✕
            </button>
          </div>
        )}

        {/* CONTENT AREA */}
        {loading ? (
          <div className="bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] p-6 space-y-4 animate-pulse">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-12 rounded-xl bg-[#E8DFC9]/45" />
            ))}
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="bg-[#FFFDF9] rounded-2xl border border-[#F4775B]/40 p-8 text-center space-y-4"
          >
            <h2 className="text-lg font-bold text-[#25272B]">
              Không thể tải danh sách danh mục
            </h2>
            <p className="text-sm text-[#25272B]/70">{loadError}</p>
            <button
              type="button"
              onClick={fetchCategories}
              className="inline-flex items-center px-5 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        ) : categories.length === 0 ? (
          <div className="bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] p-12 text-center space-y-4">
            <h2 className="text-lg font-bold text-[#25272B]">Chưa có danh mục nào</h2>
            <p className="text-sm text-[#25272B]/65">
              Hãy tạo danh mục đầu tiên để bắt đầu phân loại sách trên BOOKLY.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              + Tạo danh mục mới
            </button>
          </div>
        ) : (
          <div className="bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] overflow-hidden shadow-2xs">
            {/* DESKTOP TABLE */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E8DFC9] bg-[#FFF8EF]/70 text-xs font-bold uppercase tracking-wider text-[#25272B]/65">
                    <th className="py-3.5 px-5">Tên danh mục</th>
                    <th className="py-3.5 px-5">Slug</th>
                    <th className="py-3.5 px-5">Trạng thái</th>
                    <th className="py-3.5 px-5 text-center">Số sách</th>
                    <th className="py-3.5 px-5">Ngày tạo</th>
                    <th className="py-3.5 px-5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DFC9]/70 text-sm">
                  {categories.map((cat) => (
                    <tr
                      key={cat.id}
                      className="hover:bg-[#FFF8EF]/50 transition-colors"
                    >
                      <td className="py-4 px-5 font-bold text-[#25272B]">{cat.name}</td>
                      <td className="py-4 px-5 font-mono text-xs text-[#25272B]/70">
                        {cat.slug}
                      </td>
                      <td className="py-4 px-5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                            cat.isActive
                              ? 'bg-[#B9DDCC]/40 text-[#1B4332] border-[#2D6A4F]/25'
                              : 'bg-slate-100 text-[#25272B]/60 border-[#E8DFC9]'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              cat.isActive ? 'bg-[#2D6A4F]' : 'bg-[#25272B]/40'
                            }`}
                          />
                          {cat.isActive ? 'Đang hoạt động' : 'Đã ẩn'}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-center font-semibold text-[#25272B]">
                        {cat.booksCount}
                      </td>
                      <td className="py-4 px-5 text-xs text-[#25272B]/70">
                        {formatDate(cat.createdAt)}
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(cat)}
                            disabled={togglingId === cat.id}
                            className="px-3 py-1.5 rounded-lg border border-[#E8DFC9] bg-white hover:border-[#3457E5] hover:text-[#3457E5] text-xs font-bold text-[#25272B] transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleClick(cat)}
                            disabled={togglingId === cat.id}
                            className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer ${
                              cat.isActive
                                ? 'border-[#F4775B]/35 bg-[#F4775B]/10 text-[#C0421F] hover:bg-[#F4775B]/20'
                                : 'border-[#2D6A4F]/30 bg-[#B9DDCC]/35 text-[#1B4332] hover:bg-[#B9DDCC]/60'
                            }`}
                          >
                            {togglingId === cat.id
                              ? 'Đang xử lý...'
                              : cat.isActive
                                ? 'Tắt'
                                : 'Kích hoạt'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* MOBILE CARDS */}
            <div className="md:hidden divide-y divide-[#E8DFC9]">
              {categories.map((cat) => (
                <div key={cat.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-[#25272B]">{cat.name}</h3>
                      <p className="font-mono text-xs text-[#25272B]/60 mt-0.5">{cat.slug}</p>
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                        cat.isActive
                          ? 'bg-[#B9DDCC]/40 text-[#1B4332] border-[#2D6A4F]/25'
                          : 'bg-slate-100 text-[#25272B]/60 border-[#E8DFC9]'
                      }`}
                    >
                      {cat.isActive ? 'Đang hoạt động' : 'Đã ẩn'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#25272B]/65">
                    <span>Số sách: {cat.booksCount}</span>
                    <span>{formatDate(cat.createdAt)}</span>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(cat)}
                      disabled={togglingId === cat.id}
                      className="flex-1 py-2 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold text-[#25272B] cursor-pointer"
                    >
                      Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleClick(cat)}
                      disabled={togglingId === cat.id}
                      className={`flex-1 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                        cat.isActive
                          ? 'border-[#F4775B]/35 bg-[#F4775B]/10 text-[#C0421F]'
                          : 'border-[#2D6A4F]/30 bg-[#B9DDCC]/35 text-[#1B4332]'
                      }`}
                    >
                      {togglingId === cat.id
                        ? 'Đang xử lý...'
                        : cat.isActive
                          ? 'Tắt danh mục'
                          : 'Kích hoạt'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* CREATE / EDIT MODAL */}
      {modalMode.type !== 'closed' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="category-modal-title"
        >
          <div className="w-full max-w-md bg-[#FFFDF9] rounded-3xl border border-[#E8DFC9] p-6 sm:p-7 space-y-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="category-modal-title" className="text-xl font-black text-[#25272B]">
                {modalMode.type === 'create' ? 'Tạo danh mục mới' : 'Chỉnh sửa danh mục'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                className="p-1.5 rounded-lg text-[#25272B]/60 hover:text-[#25272B] hover:bg-[#FFF8EF] cursor-pointer"
                aria-label="Đóng"
              >
                ✕
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-xl bg-[#F4775B]/15 border border-[#F4775B]/35 px-3.5 py-2.5 text-xs font-semibold text-[#C0421F]"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="category-name-input"
                  className="block text-xs font-bold uppercase tracking-wider text-[#25272B]/80"
                >
                  Tên danh mục <span className="text-[#F4775B]">*</span>
                </label>
                <input
                  id="category-name-input"
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  maxLength={150}
                  placeholder="Ví dụ: Văn học & Tiểu thuyết"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B] focus:outline-hidden focus:border-[#3457E5] focus:ring-2 focus:ring-[#3457E5]/15"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="category-slug-input"
                  className="block text-xs font-bold uppercase tracking-wider text-[#25272B]/80"
                >
                  Slug URL {modalMode.type === 'edit' && <span className="text-[#F4775B]">*</span>}
                </label>
                <input
                  id="category-slug-input"
                  type="text"
                  value={formSlug}
                  onChange={(e) => setFormSlug(e.target.value)}
                  maxLength={180}
                  placeholder={
                    modalMode.type === 'create'
                      ? 'Để trống để hệ thống tự sinh từ tên'
                      : 'Ví dụ: van-hoc-tieu-thuyet'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm font-mono text-[#25272B] focus:outline-hidden focus:border-[#3457E5] focus:ring-2 focus:ring-[#3457E5]/15"
                  required={modalMode.type === 'edit'}
                />
                {modalMode.type === 'create' && (
                  <p className="text-[11px] text-[#25272B]/55">
                    Nếu bỏ trống, backend sẽ tự động chuẩn hóa tiếng Việt thành slug hợp lệ.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold text-[#25272B] hover:border-[#25272B]/40 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? 'Đang lưu...'
                    : modalMode.type === 'create'
                      ? 'Tạo mới'
                      : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DEACTIVATE MODAL */}
      {confirmDeactivate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-deactivate-title"
        >
          <div className="w-full max-w-md bg-[#FFFDF9] rounded-3xl border border-[#E8DFC9] p-6 sm:p-7 space-y-5 shadow-xl">
            <div className="space-y-2">
              <h2 id="confirm-deactivate-title" className="text-lg font-black text-[#25272B]">
                Xác nhận tắt danh mục
              </h2>
              <p className="text-sm text-[#25272B]/75 leading-relaxed">
                Bạn có chắc chắn muốn ẩn danh mục{' '}
                <span className="font-bold text-[#25272B]">"{confirmDeactivate.name}"</span> khỏi
                cửa hàng không? Dữ liệu vẫn được giữ lại và có thể kích hoạt lại bất cứ lúc nào.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeactivate(null)}
                disabled={togglingId === confirmDeactivate.id}
                className="px-4 py-2.5 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold text-[#25272B] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void executeStatusToggle(confirmDeactivate, false)}
                disabled={togglingId === confirmDeactivate.id}
                className="px-5 py-2.5 rounded-xl bg-[#C0421F] hover:bg-[#A03417] text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
              >
                {togglingId === confirmDeactivate.id ? 'Đang xử lý...' : 'Xác nhận tắt'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
