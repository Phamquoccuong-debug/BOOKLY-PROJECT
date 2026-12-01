import { useState, useEffect, useCallback, type FormEvent } from 'react'
import { useAuth } from '../../context/useAuth'
import {
  getActiveCategories,
  getAllCategoriesForAdmin,
} from '../../services/categoryService'
import {
  adjustInventory,
  getInventoryList,
  getInventoryLogs,
  importInventory,
  updateLowStockThreshold,
} from '../../services/inventoryService'
import type {
  InventoryItem,
  InventoryLog,
  StockStatusFilter,
} from '../../types/inventory'

interface CategoryOption {
  id: number
  name: string
}

type ActionModal =
  | { type: 'closed' }
  | { type: 'import'; item: InventoryItem }
  | { type: 'adjust'; item: InventoryItem }
  | { type: 'threshold'; item: InventoryItem }

interface FeedbackBanner {
  type: 'success' | 'error'
  message: string
}

const PAGE_SIZE = 12
const LOGS_PAGE_SIZE = 10

function formatDate(isoString: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(isoString))
  } catch {
    return isoString
  }
}

function getStockBadge(item: InventoryItem): { label: string; className: string } {
  if (item.availableStock <= 0) {
    return {
      label: 'Hết hàng',
      className: 'bg-[#F4775B]/15 text-[#C0421F] border-[#F4775B]/35',
    }
  }
  if (item.isLowStock) {
    return {
      label: 'Sắp hết hàng',
      className: 'bg-[#F5D66B]/35 text-[#9A6B00] border-[#F5D66B]',
    }
  }
  return {
    label: 'Còn hàng',
    className: 'bg-[#B9DDCC]/40 text-[#1B4332] border-[#2D6A4F]/25',
  }
}

function formatReasonLabel(reason: string): { label: string; className: string } {
  switch (reason) {
    case 'IMPORT':
      return {
        label: 'IMPORT (Nhập kho)',
        className: 'bg-[#B9DDCC]/40 text-[#1B4332] border-[#2D6A4F]/25',
      }
    case 'ADJUST':
      return {
        label: 'ADJUST (Kiểm kê)',
        className: 'bg-[#F5D66B]/35 text-[#9A6B00] border-[#F5D66B]',
      }
    case 'ORDER_RESERVE':
      return {
        label: 'ORDER_RESERVE',
        className: 'bg-[#3457E5]/10 text-[#3457E5] border-[#3457E5]/25',
      }
    case 'ORDER_RELEASE':
      return {
        label: 'ORDER_RELEASE',
        className: 'bg-slate-100 text-[#25272B]/75 border-[#E8DFC9]',
      }
    case 'ORDER_CONFIRM':
      return {
        label: 'ORDER_CONFIRM',
        className: 'bg-[#7C3AED]/10 text-[#7C3AED] border-[#7C3AED]/25',
      }
    default:
      return {
        label: reason,
        className: 'bg-slate-100 text-[#25272B]/75 border-[#E8DFC9]',
      }
  }
}

export function AdminInventoryPage() {
  const { user, status: authStatus } = useAuth()

  const isAdmin = authStatus === 'authenticated' && user?.role === 'Admin'
  const isStaff = authStatus === 'authenticated' && user?.role === 'Staff'
  const canAccess = isAdmin || isStaff

  // Filters & Pagination
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [filterCategoryId, setFilterCategoryId] = useState('')
  const [filterStockStatus, setFilterStockStatus] = useState<StockStatusFilter>('all')
  const [page, setPage] = useState(1)

  // Data state
  const [items, setItems] = useState<InventoryItem[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [categories, setCategories] = useState<CategoryOption[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null)

  // Action modal state (Import / Adjust / Threshold)
  const [actionModal, setActionModal] = useState<ActionModal>({ type: 'closed' })
  const [inputValue, setInputValue] = useState('')
  const [confirmAdjustStep, setConfirmAdjustStep] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Logs modal state
  const [logsItem, setLogsItem] = useState<InventoryItem | null>(null)
  const [logs, setLogs] = useState<InventoryLog[]>([])
  const [logsPage, setLogsPage] = useState(1)
  const [logsTotalPages, setLogsTotalPages] = useState(0)
  const [logsTotalCount, setLogsTotalCount] = useState(0)
  const [loadingLogs, setLoadingLogs] = useState(false)
  const [logsError, setLogsError] = useState<string | null>(null)

  // Redirect unauthenticated users to Login
  useEffect(() => {
    if (authStatus === 'unauthenticated') {
      window.location.hash = '#/login'
    }
  }, [authStatus])

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Load categories for dropdown filter
  useEffect(() => {
    if (!canAccess) return
    let isMounted = true

    async function loadCategories() {
      const res = isAdmin
        ? await getAllCategoriesForAdmin()
        : await getActiveCategories()
      if (!isMounted) return
      if (res.ok) {
        setCategories(res.data.map((c) => ({ id: c.id, name: c.name })))
      }
    }

    void loadCategories()
    return () => {
      isMounted = false
    }
  }, [canAccess, isAdmin])

  const fetchInventory = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    const res = await getInventoryList({
      search: debouncedSearch || undefined,
      categoryId: filterCategoryId ? Number(filterCategoryId) : undefined,
      stockStatus: filterStockStatus,
      page,
      pageSize: PAGE_SIZE,
    })

    if (res.ok) {
      setItems(res.data.items)
      setTotalCount(res.data.totalCount)
      setTotalPages(res.data.totalPages)
    } else {
      if (res.code === 'unauthorized') {
        window.location.hash = '#/login'
        return
      }
      setLoadError(res.message)
    }
    setLoading(false)
  }, [debouncedSearch, filterCategoryId, filterStockStatus, page])

  useEffect(() => {
    if (!canAccess) return
    let isMounted = true

    async function load() {
      setLoading(true)
      setLoadError(null)
      const res = await getInventoryList({
        search: debouncedSearch || undefined,
        categoryId: filterCategoryId ? Number(filterCategoryId) : undefined,
        stockStatus: filterStockStatus,
        page,
        pageSize: PAGE_SIZE,
      })

      if (!isMounted) return
      if (res.ok) {
        setItems(res.data.items)
        setTotalCount(res.data.totalCount)
        setTotalPages(res.data.totalPages)
      } else {
        if (res.code === 'unauthorized') {
          window.location.hash = '#/login'
          return
        }
        setLoadError(res.message)
      }
      setLoading(false)
    }

    void load()
    return () => {
      isMounted = false
    }
  }, [canAccess, debouncedSearch, filterCategoryId, filterStockStatus, page])

  const loadBookLogs = useCallback(async (bookId: number, targetPage: number) => {
    setLoadingLogs(true)
    setLogsError(null)
    const res = await getInventoryLogs(bookId, targetPage, LOGS_PAGE_SIZE)
    if (res.ok) {
      setLogs(res.data.items)
      setLogsTotalCount(res.data.totalCount)
      setLogsTotalPages(res.data.totalPages)
      setLogsPage(res.data.page)
    } else {
      if (res.code === 'unauthorized') {
        window.location.hash = '#/login'
        return
      }
      setLogsError(res.message)
    }
    setLoadingLogs(false)
  }, [])

  const openLogsModal = (item: InventoryItem) => {
    setLogsItem(item)
    setLogs([])
    setLogsPage(1)
    setLogsTotalCount(0)
    setLogsTotalPages(0)
    void loadBookLogs(item.bookId, 1)
  }

  const openImportModal = (item: InventoryItem) => {
    setInputValue('1')
    setConfirmAdjustStep(false)
    setModalError(null)
    setActionModal({ type: 'import', item })
  }

  const openAdjustModal = (item: InventoryItem) => {
    if (!isAdmin) return
    setInputValue(String(item.quantityOnHand))
    setConfirmAdjustStep(false)
    setModalError(null)
    setActionModal({ type: 'adjust', item })
  }

  const openThresholdModal = (item: InventoryItem) => {
    if (!isAdmin) return
    setInputValue(String(item.lowStockThreshold))
    setConfirmAdjustStep(false)
    setModalError(null)
    setActionModal({ type: 'threshold', item })
  }

  const closeActionModal = () => {
    if (submitting) return
    setActionModal({ type: 'closed' })
    setConfirmAdjustStep(false)
    setModalError(null)
  }

  const handleActionSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting || actionModal.type === 'closed') return
    setModalError(null)

    const parsed = Number(inputValue.trim())

    if (actionModal.type === 'import') {
      if (!Number.isInteger(parsed) || parsed <= 0) {
        setModalError('Số lượng nhập kho phải là số nguyên lớn hơn 0.')
        return
      }

      setSubmitting(true)
      try {
        const res = await importInventory(actionModal.item.bookId, {
          importQuantity: parsed,
        })
        if (res.ok) {
          setActionModal({ type: 'closed' })
          setFeedback({
            type: 'success',
            message: `Đã nhập thêm ${parsed} cuốn cho "${res.data.title}" (Tồn kho mới: ${res.data.quantityOnHand}).`,
          })
          await fetchInventory()
        } else {
          if (res.code === 'unauthorized') {
            window.location.hash = '#/login'
            return
          }
          setModalError(res.message)
        }
      } finally {
        setSubmitting(false)
      }
      return
    }

    if (actionModal.type === 'adjust') {
      if (!isAdmin) return
      if (!Number.isInteger(parsed) || parsed < 0) {
        setModalError('Số lượng tồn kho thực tế phải là số nguyên lớn hơn hoặc bằng 0.')
        return
      }
      if (parsed < actionModal.item.quantityReserved) {
        setModalError(
          `Số lượng thực tế (${parsed}) không được nhỏ hơn số lượng đang giữ cho đơn hàng (${actionModal.item.quantityReserved}).`,
        )
        return
      }
      if (parsed === actionModal.item.quantityOnHand) {
        setModalError('Số lượng mới trùng với số lượng hiện tại (không có thay đổi).')
        return
      }

      if (!confirmAdjustStep) {
        setConfirmAdjustStep(true)
        return
      }

      setSubmitting(true)
      try {
        const res = await adjustInventory(actionModal.item.bookId, {
          newQuantityOnHand: parsed,
        })
        if (res.ok) {
          setActionModal({ type: 'closed' })
          setConfirmAdjustStep(false)
          setFeedback({
            type: 'success',
            message: `Đã điều chỉnh tồn kho sách "${res.data.title}" thành ${res.data.quantityOnHand}.`,
          })
          await fetchInventory()
        } else {
          if (res.code === 'unauthorized') {
            window.location.hash = '#/login'
            return
          }
          setConfirmAdjustStep(false)
          setModalError(res.message)
        }
      } finally {
        setSubmitting(false)
      }
      return
    }

    if (actionModal.type === 'threshold') {
      if (!isAdmin) return
      if (!Number.isInteger(parsed) || parsed < 0) {
        setModalError('Ngưỡng cảnh báo tồn kho thấp phải là số nguyên lớn hơn hoặc bằng 0.')
        return
      }

      setSubmitting(true)
      try {
        const res = await updateLowStockThreshold(actionModal.item.bookId, {
          lowStockThreshold: parsed,
        })
        if (res.ok) {
          setActionModal({ type: 'closed' })
          setFeedback({
            type: 'success',
            message: `Đã cập nhật ngưỡng cảnh báo sách "${res.data.title}" thành ${res.data.lowStockThreshold}.`,
          })
          await fetchInventory()
        } else {
          if (res.code === 'unauthorized') {
            window.location.hash = '#/login'
            return
          }
          setModalError(res.message)
        }
      } finally {
        setSubmitting(false)
      }
    }
  }

  // 1. Auth Loading / Redirecting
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

  // 2. Auth Error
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

  // 3. Forbidden (Customer)
  if (!canAccess) {
    return (
      <main className="flex-1 w-full bg-[#FFF8EF] py-16 sm:py-24">
        <div className="max-w-xl mx-auto px-4">
          <div className="bg-[#FFFDF9] rounded-3xl border border-[#F4775B]/35 p-8 sm:p-10 text-center space-y-5 shadow-xs">
            <p className="text-xs font-bold uppercase tracking-widest text-[#F4775B]">
              403 • ACCESS DENIED
            </p>
            <h1 className="text-2xl sm:text-3xl font-black text-[#25272B]">
              Không đủ quyền truy cập
            </h1>
            <p className="text-sm text-[#25272B]/70 leading-relaxed">
              Trang quản lý tồn kho chỉ dành cho tài khoản{' '}
              <span className="font-bold text-[#7C3AED]">Admin</span> hoặc{' '}
              <span className="font-bold text-[#0D9488]">Staff</span>. Tài khoản hiện tại của bạn
              ({user?.role}) không được phép truy cập.
            </p>
            <div className="pt-2">
              <a
                href="#/discover"
                className="inline-flex items-center px-6 py-3 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-sm font-bold transition-colors"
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
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0D9488]/10 border border-[#0D9488]/20">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" aria-hidden="true" />
              <span className="text-xs font-bold tracking-widest text-[#0D9488] uppercase">
                {isAdmin ? 'ADMIN PORTAL' : 'STAFF PORTAL'} • QUẢN LÝ TỒN KHO
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#25272B] tracking-tight">
              Quản lý tồn kho sách
            </h1>
            <p className="text-sm text-[#25272B]/70">
              {isAdmin
                ? 'Theo dõi tồn kho, nhập hàng, điều chỉnh kiểm kê, cấu hình ngưỡng cảnh báo và xem lịch sử kho.'
                : 'Theo dõi tồn kho, nhập hàng và xem lịch sử giao dịch kho.'}
            </p>
          </div>

          <button
            type="button"
            onClick={fetchInventory}
            disabled={loading}
            className="self-start sm:self-auto px-4 py-2.5 rounded-xl border border-[#E8DFC9] bg-white hover:border-[#3457E5] text-xs sm:text-sm font-semibold text-[#25272B] transition-colors disabled:opacity-50 cursor-pointer"
          >
            Làm mới
          </button>
        </div>

        {/* FILTER & SEARCH BAR */}
        <div className="bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5">
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm theo tên sách hoặc ISBN..."
              aria-label="Tìm kiếm tồn kho theo tên sách hoặc ISBN"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B] focus:outline-hidden focus:border-[#3457E5]"
            />
          </div>

          <div className="sm:col-span-4">
            <select
              value={filterCategoryId}
              onChange={(e) => {
                setFilterCategoryId(e.target.value)
                setPage(1)
              }}
              aria-label="Lọc theo danh mục"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B] focus:outline-hidden focus:border-[#3457E5]"
            >
              <option value="">Tất cả danh mục</option>
              {categories.map((cat) => (
                <option key={cat.id} value={String(cat.id)}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={filterStockStatus}
              onChange={(e) => {
                setFilterStockStatus(e.target.value as StockStatusFilter)
                setPage(1)
              }}
              aria-label="Lọc theo tình trạng tồn kho"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B] focus:outline-hidden focus:border-[#3457E5]"
            >
              <option value="all">Tất cả trạng thái kho</option>
              <option value="in_stock">Còn hàng</option>
              <option value="low_stock">Sắp hết hàng</option>
              <option value="out_of_stock">Hết hàng</option>
            </select>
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

        {/* INVENTORY LIST */}
        {loading ? (
          <div className="bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] p-6 space-y-4 animate-pulse">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="h-12 rounded-xl bg-[#E8DFC9]/45" />
            ))}
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="bg-[#FFFDF9] rounded-2xl border border-[#F4775B]/40 p-8 text-center space-y-4"
          >
            <h2 className="text-lg font-bold text-[#25272B]">
              Không thể tải dữ liệu tồn kho
            </h2>
            <p className="text-sm text-[#25272B]/70">{loadError}</p>
            <button
              type="button"
              onClick={fetchInventory}
              className="px-5 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs font-bold cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] p-12 text-center space-y-3">
            <h2 className="text-lg font-bold text-[#25272B]">
              Không có dữ liệu tồn kho phù hợp
            </h2>
            <p className="text-sm text-[#25272B]/65">
              Chưa có đầu sách nào khớp với điều kiện tìm kiếm hoặc bộ lọc hiện tại.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-xs font-semibold text-[#25272B]/65">
              Tổng cộng: <span className="font-bold text-[#25272B]">{totalCount}</span> đầu sách trong kho
            </div>

            <div className="bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] overflow-hidden shadow-2xs">
              {/* DESKTOP TABLE */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E8DFC9] bg-[#FFF8EF]/70 text-xs font-bold uppercase tracking-wider text-[#25272B]/65">
                      <th className="py-3.5 px-4">Sách & ISBN</th>
                      <th className="py-3.5 px-4">Danh mục</th>
                      <th className="py-3.5 px-4 text-center">Thực tế</th>
                      <th className="py-3.5 px-4 text-center">Đang giữ</th>
                      <th className="py-3.5 px-4 text-center">Khả dụng</th>
                      <th className="py-3.5 px-4 text-center">Ngưỡng</th>
                      <th className="py-3.5 px-4">Tình trạng</th>
                      <th className="py-3.5 px-4">Cập nhật</th>
                      <th className="py-3.5 px-4 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8DFC9]/70 text-sm">
                    {items.map((item) => {
                      const badge = getStockBadge(item)
                      return (
                        <tr key={item.bookId} className="hover:bg-[#FFF8EF]/50 transition-colors">
                          <td className="py-4 px-4 max-w-[240px]">
                            <p className="font-bold text-[#25272B] line-clamp-1">{item.title}</p>
                            <p className="font-mono text-xs text-[#25272B]/60 mt-0.5">
                              {item.isbn ? `ISBN: ${item.isbn}` : `Book #${item.bookId}`}
                            </p>
                          </td>
                          <td className="py-4 px-4 text-xs font-semibold text-[#3457E5]">
                            {item.categoryName}
                          </td>
                          <td className="py-4 px-4 text-center font-bold text-[#25272B]">
                            {item.quantityOnHand}
                          </td>
                          <td className="py-4 px-4 text-center font-semibold text-[#25272B]/75">
                            {item.quantityReserved}
                          </td>
                          <td className="py-4 px-4 text-center font-black text-[#25272B]">
                            {item.availableStock}
                          </td>
                          <td className="py-4 px-4 text-center text-xs font-semibold text-[#25272B]/75">
                            {item.lowStockThreshold}
                          </td>
                          <td className="py-4 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="py-4 px-4 text-xs text-[#25272B]/70 whitespace-nowrap">
                            {formatDate(item.updatedAt)}
                          </td>
                          <td className="py-4 px-4">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openImportModal(item)}
                                className="px-2.5 py-1.5 rounded-lg border border-[#2D6A4F]/30 bg-[#B9DDCC]/35 hover:bg-[#B9DDCC]/60 text-xs font-bold text-[#1B4332] cursor-pointer"
                              >
                                Nhập kho
                              </button>
                              {isAdmin && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openAdjustModal(item)}
                                    className="px-2.5 py-1.5 rounded-lg border border-[#F5D66B] bg-[#F5D66B]/30 hover:bg-[#F5D66B]/50 text-xs font-bold text-[#9A6B00] cursor-pointer"
                                  >
                                    Kiểm kê
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openThresholdModal(item)}
                                    className="px-2.5 py-1.5 rounded-lg border border-[#E8DFC9] bg-white hover:border-[#3457E5] text-xs font-bold text-[#25272B] cursor-pointer"
                                  >
                                    Ngưỡng
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => openLogsModal(item)}
                                className="px-2.5 py-1.5 rounded-lg border border-[#E8DFC9] bg-white hover:border-[#3457E5] text-xs font-bold text-[#3457E5] cursor-pointer"
                              >
                                Lịch sử
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* MOBILE & TABLET CARDS */}
              <div className="lg:hidden divide-y divide-[#E8DFC9]">
                {items.map((item) => {
                  const badge = getStockBadge(item)
                  return (
                    <div key={item.bookId} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-[#25272B]">{item.title}</h3>
                          <p className="font-mono text-xs text-[#25272B]/60">
                            {item.isbn || `Book #${item.bookId}`} • {item.categoryName}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-2 text-center bg-[#FFF8EF] p-2.5 rounded-xl border border-[#E8DFC9] text-xs">
                        <div>
                          <span className="block text-[10px] text-[#25272B]/55 uppercase font-bold">Thực tế</span>
                          <span className="font-bold text-[#25272B]">{item.quantityOnHand}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-[#25272B]/55 uppercase font-bold">Đang giữ</span>
                          <span className="font-bold text-[#25272B]">{item.quantityReserved}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-[#25272B]/55 uppercase font-bold">Khả dụng</span>
                          <span className="font-black text-[#25272B]">{item.availableStock}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-[#25272B]/55 uppercase font-bold">Ngưỡng</span>
                          <span className="font-bold text-[#25272B]">{item.lowStockThreshold}</span>
                        </div>
                      </div>

                      <p className="text-[11px] text-[#25272B]/60">
                        Cập nhật: {formatDate(item.updatedAt)}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => openImportModal(item)}
                          className="flex-1 py-2 px-3 rounded-xl border border-[#2D6A4F]/30 bg-[#B9DDCC]/35 text-xs font-bold text-[#1B4332] cursor-pointer"
                        >
                          Nhập kho
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => openAdjustModal(item)}
                              className="flex-1 py-2 px-3 rounded-xl border border-[#F5D66B] bg-[#F5D66B]/30 text-xs font-bold text-[#9A6B00] cursor-pointer"
                            >
                              Kiểm kê
                            </button>
                            <button
                              type="button"
                              onClick={() => openThresholdModal(item)}
                              className="flex-1 py-2 px-3 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold text-[#25272B] cursor-pointer"
                            >
                              Ngưỡng
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => openLogsModal(item)}
                          className="flex-1 py-2 px-3 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold text-[#3457E5] cursor-pointer"
                        >
                          Lịch sử
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* PAGINATION */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3.5 py-2 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold disabled:opacity-45 cursor-pointer"
                >
                  Trước
                </button>
                <span className="text-xs font-bold text-[#25272B]">
                  Trang {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3.5 py-2 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold disabled:opacity-45 cursor-pointer"
                >
                  Sau
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* IMPORT / ADJUST / THRESHOLD MODAL */}
      {actionModal.type !== 'closed' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inventory-action-modal-title"
        >
          <div className="w-full max-w-md bg-[#FFFDF9] rounded-3xl border border-[#E8DFC9] p-6 sm:p-7 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="inventory-action-modal-title" className="text-xl font-black text-[#25272B]">
                  {actionModal.type === 'import'
                    ? 'Nhập thêm hàng'
                    : actionModal.type === 'adjust'
                      ? 'Điều chỉnh tồn kho (Kiểm kê)'
                      : 'Cập nhật ngưỡng cảnh báo'}
                </h2>
                <p className="text-xs text-[#25272B]/70 mt-1 font-semibold">
                  {actionModal.item.title}
                </p>
              </div>
              <button
                type="button"
                onClick={closeActionModal}
                disabled={submitting}
                className="p-1.5 rounded-lg text-[#25272B]/60 hover:text-[#25272B] cursor-pointer"
                aria-label="Đóng"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 bg-[#FFF8EF] p-3 rounded-2xl border border-[#E8DFC9] text-center text-xs">
              <div>
                <span className="block text-[10px] font-bold uppercase text-[#25272B]/55">Thực tế</span>
                <span className="font-bold text-[#25272B]">{actionModal.item.quantityOnHand}</span>
              </div>
              <div>
                <span className="block text-[10px] font-bold uppercase text-[#25272B]/55">Đang giữ</span>
                <span className="font-bold text-[#25272B]">{actionModal.item.quantityReserved}</span>
              </div>
              <div>
                <span className="block text-[10px] font-bold uppercase text-[#25272B]/55">Khả dụng</span>
                <span className="font-black text-[#25272B]">{actionModal.item.availableStock}</span>
              </div>
            </div>

            {modalError && (
              <div
                role="alert"
                className="rounded-xl bg-[#F4775B]/15 border border-[#F4775B]/35 px-3.5 py-2.5 text-xs font-semibold text-[#C0421F]"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={handleActionSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="inventory-action-input"
                  className="block text-xs font-bold uppercase text-[#25272B]/80"
                >
                  {actionModal.type === 'import'
                    ? 'Số lượng nhập thêm (> 0)'
                    : actionModal.type === 'adjust'
                      ? 'Số lượng thực tế mới (>= đang giữ)'
                      : 'Ngưỡng cảnh báo tồn kho thấp (>= 0)'}
                </label>
                <input
                  id="inventory-action-input"
                  type="number"
                  min={actionModal.type === 'import' ? 1 : 0}
                  value={inputValue}
                  onChange={(e) => {
                    setInputValue(e.target.value)
                    setConfirmAdjustStep(false)
                  }}
                  required
                  disabled={submitting}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B]"
                />
              </div>

              {actionModal.type === 'adjust' && confirmAdjustStep && (
                <div className="rounded-xl bg-[#F5D66B]/30 border border-[#F5D66B] p-3 text-xs text-[#9A6B00] font-semibold">
                  Xác nhận thay đổi số lượng thực tế từ{' '}
                  <strong>{actionModal.item.quantityOnHand}</strong> sang{' '}
                  <strong>{Number(inputValue)}</strong> (Chênh lệch:{' '}
                  {Number(inputValue) - actionModal.item.quantityOnHand > 0 ? '+' : ''}
                  {Number(inputValue) - actionModal.item.quantityOnHand})?
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={closeActionModal}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold text-[#25272B] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? 'Đang xử lý...'
                    : actionModal.type === 'adjust' && !confirmAdjustStep
                      ? 'Tiếp tục xác nhận'
                      : actionModal.type === 'adjust'
                        ? 'Xác nhận điều chỉnh'
                        : 'Lưu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INVENTORY LOGS MODAL */}
      {logsItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inventory-logs-modal-title"
        >
          <div className="w-full max-w-3xl bg-[#FFFDF9] rounded-3xl border border-[#E8DFC9] p-6 sm:p-7 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#3457E5]">
                  Lịch sử giao dịch kho
                </span>
                <h2 id="inventory-logs-modal-title" className="text-xl font-black text-[#25272B] mt-0.5">
                  {logsItem.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLogsItem(null)}
                className="p-1.5 rounded-lg text-[#25272B]/60 hover:text-[#25272B] cursor-pointer"
                aria-label="Đóng lịch sử"
              >
                ✕
              </button>
            </div>

            {loadingLogs ? (
              <div className="space-y-3 animate-pulse">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div key={idx} className="h-10 rounded-xl bg-[#E8DFC9]/45" />
                ))}
              </div>
            ) : logsError ? (
              <div
                role="alert"
                className="rounded-2xl bg-[#F4775B]/15 border border-[#F4775B]/35 p-5 text-center space-y-3"
              >
                <p className="text-xs font-semibold text-[#C0421F]">{logsError}</p>
                <button
                  type="button"
                  onClick={() => void loadBookLogs(logsItem.bookId, logsPage)}
                  className="px-4 py-2 rounded-xl bg-[#3457E5] text-white text-xs font-bold cursor-pointer"
                >
                  Thử lại
                </button>
              </div>
            ) : logs.length === 0 ? (
              <div className="rounded-2xl border border-[#E8DFC9] bg-[#FFF8EF] p-8 text-center text-sm text-[#25272B]/70">
                Cuốn sách này chưa có lịch sử biến động kho nào.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="text-xs font-semibold text-[#25272B]/65">
                  Tổng số giao dịch: <strong>{logsTotalCount}</strong>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-[#E8DFC9] bg-white">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E8DFC9] bg-[#FFF8EF] text-[11px] font-bold uppercase text-[#25272B]/65">
                        <th className="py-3 px-3.5">Thời gian</th>
                        <th className="py-3 px-3.5">Loại</th>
                        <th className="py-3 px-3.5 text-center">Thay đổi</th>
                        <th className="py-3 px-3.5">Người thực hiện</th>
                        <th className="py-3 px-3.5">Order ID</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8DFC9]/70">
                      {logs.map((log) => {
                        const reasonStyle = formatReasonLabel(log.reason)
                        return (
                          <tr key={log.id}>
                            <td className="py-3 px-3.5 whitespace-nowrap text-[#25272B]/75">
                              {formatDate(log.createdAt)}
                            </td>
                            <td className="py-3 px-3.5">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold border ${reasonStyle.className}`}
                              >
                                {reasonStyle.label}
                              </span>
                            </td>
                            <td
                              className={`py-3 px-3.5 text-center font-black ${
                                log.changeQty > 0 ? 'text-[#1B4332]' : 'text-[#C0421F]'
                              }`}
                            >
                              {log.changeQty > 0 ? `+${log.changeQty}` : log.changeQty}
                            </td>
                            <td className="py-3 px-3.5 text-[#25272B]">
                              {log.createdByName || log.createdByEmail || (log.createdBy ? `User #${log.createdBy}` : 'Hệ thống')}
                            </td>
                            <td className="py-3 px-3.5 font-mono text-[#25272B]/70">
                              {log.orderId !== null ? `#${log.orderId}` : '—'}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {logsTotalPages > 1 && (
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={logsPage <= 1 || loadingLogs}
                      onClick={() => void loadBookLogs(logsItem.bookId, logsPage - 1)}
                      className="px-3 py-1.5 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold disabled:opacity-45 cursor-pointer"
                    >
                      Trước
                    </button>
                    <span className="text-xs font-bold text-[#25272B]">
                      Trang {logsPage} / {logsTotalPages}
                    </span>
                    <button
                      type="button"
                      disabled={logsPage >= logsTotalPages || loadingLogs}
                      onClick={() => void loadBookLogs(logsItem.bookId, logsPage + 1)}
                      className="px-3 py-1.5 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold disabled:opacity-45 cursor-pointer"
                    >
                      Sau
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setLogsItem(null)}
                className="px-5 py-2.5 rounded-xl bg-[#3457E5] text-white text-xs font-bold cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
