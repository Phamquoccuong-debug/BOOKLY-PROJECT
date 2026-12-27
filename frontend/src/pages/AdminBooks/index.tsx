import { useState, useEffect, useCallback, type FormEvent, type KeyboardEvent } from 'react'
import { resolveMediaUrl } from '../../config/api'
import { useAuth } from '../../context/useAuth'
import { uploadImage } from '../../services/uploadService'
import { BookPreviewEditorModal } from './components/BookPreviewEditorModal'
import {
  createBook,
  formatPriceVnd,
  getAdminBookById,
  getAdminBooks,
  getAuthors,
  getPublishers,
  updateBookBasic,
  updateBookByAdmin,
  updateBookStatus,
} from '../../services/bookService'
import {
  getActiveCategories,
  getAllCategoriesForAdmin,
} from '../../services/categoryService'
import type {
  AuthorSummary,
  BookManagement,
  BookStatus,
  PublisherSummary,
} from '../../types/book'

interface CategoryOption {
  id: number
  name: string
}

type ModalMode =
  | { type: 'closed' }
  | { type: 'create' }
  | { type: 'edit_basic'; book: BookManagement }
  | { type: 'edit_admin'; book: BookManagement }

interface FeedbackBanner {
  type: 'success' | 'error'
  message: string
}

const PAGE_SIZE = 12

function collapseSpaces(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

function normalizeSearchText(value: string): string {
  return collapseSpaces(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
}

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

export function AdminBooksPage() {
  const { user, status: authStatus } = useAuth()

  const isAdmin = authStatus === 'authenticated' && user?.role === 'Admin'
  const isStaff = authStatus === 'authenticated' && user?.role === 'Staff'
  const canAccess = isAdmin || isStaff

  // Filters & Pagination
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [filterCategoryId, setFilterCategoryId] = useState<string>('')
  const [filterStatus, setFilterStatus] = useState<'' | BookStatus>('')
  const [page, setPage] = useState(1)

  // Data state
  const [books, setBooks] = useState<BookManagement[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  // Lookup options (Categories, Authors, Publishers)
  const [categories, setCategories] = useState<CategoryOption[]>([])
  const [authors, setAuthors] = useState<AuthorSummary[]>([])
  const [publishers, setPublishers] = useState<PublisherSummary[]>([])
  const [lookupsLoaded, setLookupsLoaded] = useState(false)
  const [loadingLookups, setLoadingLookups] = useState(false)
  const [lookupError, setLookupError] = useState<string | null>(null)

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null)

  // Detail modal state
  const [detailBook, setDetailBook] = useState<BookManagement | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  // Create / Edit modal state
  const [modalMode, setModalMode] = useState<ModalMode>({ type: 'closed' })
  const [formTitle, setFormTitle] = useState('')
  const [formIsbn, setFormIsbn] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [formPrice, setFormPrice] = useState('0')
  const [formCategoryId, setFormCategoryId] = useState('')
  const [formPublisherInput, setFormPublisherInput] = useState('')
  const [publisherDropdownOpen, setPublisherDropdownOpen] = useState(false)
  const [formAuthorNames, setFormAuthorNames] = useState<string[]>([])
  const [authorInput, setAuthorInput] = useState('')
  const [authorDropdownOpen, setAuthorDropdownOpen] = useState(false)
  const [formCoverUrl, setFormCoverUrl] = useState('')
  const [uploadingCover, setUploadingCover] = useState(false)
  const [formYear, setFormYear] = useState('')
  const [formPages, setFormPages] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Book preview pages editor modal state (Staff & Admin)
  const [previewEditorBook, setPreviewEditorBook] = useState<{
    id: number
    title: string
  } | null>(null)

  // Status confirmation modal state (Admin only)
  const [confirmStatusBook, setConfirmStatusBook] = useState<{
    book: BookManagement
    nextStatus: BookStatus
  } | null>(null)
  const [togglingId, setTogglingId] = useState<number | null>(null)

  // Redirect unauthenticated users to Login
  useEffect(() => {
    if (authStatus === 'unauthenticated') {
      window.location.hash = '#/login'
    }
  }, [authStatus])

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Load categories for dropdowns (Admin uses admin/categories, Staff uses active categories)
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

  const fetchBooks = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    const res = await getAdminBooks({
      search: debouncedSearch || undefined,
      categoryId: filterCategoryId ? Number(filterCategoryId) : undefined,
      status: filterStatus || undefined,
      page,
      pageSize: PAGE_SIZE,
    })

    if (res.ok) {
      setBooks(res.data.items)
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
  }, [debouncedSearch, filterCategoryId, filterStatus, page])

  useEffect(() => {
    if (!canAccess) return
    let isMounted = true

    async function load() {
      setLoading(true)
      setLoadError(null)
      const res = await getAdminBooks({
        search: debouncedSearch || undefined,
        categoryId: filterCategoryId ? Number(filterCategoryId) : undefined,
        status: filterStatus || undefined,
        page,
        pageSize: PAGE_SIZE,
      })

      if (!isMounted) return
      if (res.ok) {
        setBooks(res.data.items)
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
  }, [canAccess, debouncedSearch, filterCategoryId, filterStatus, page])

  const handleOpenDetail = async (id: number) => {
    setLoadingDetail(true)
    setFeedback(null)
    const res = await getAdminBookById(id)
    if (res.ok) {
      setDetailBook(res.data)
    } else {
      if (res.code === 'unauthorized') {
        window.location.hash = '#/login'
        return
      }
      setFeedback({ type: 'error', message: res.message })
    }
    setLoadingDetail(false)
  }

  const ensureLookupsLoaded = useCallback(
    async (force = false) => {
      if (lookupsLoaded && !force) return
      setLoadingLookups(true)
      setLookupError(null)

      const [authorsRes, publishersRes] = await Promise.all([
        getAuthors(),
        getPublishers(),
      ])

      if (
        (!authorsRes.ok && authorsRes.code === 'unauthorized') ||
        (!publishersRes.ok && publishersRes.code === 'unauthorized')
      ) {
        window.location.hash = '#/login'
        return
      }

      if (!authorsRes.ok || !publishersRes.ok) {
        const errors: string[] = []
        if (!authorsRes.ok) errors.push(authorsRes.message)
        if (!publishersRes.ok) errors.push(publishersRes.message)
        setLookupError(errors.join(' '))
        setLoadingLookups(false)
        return
      }

      setAuthors(authorsRes.data)
      setPublishers(publishersRes.data)
      setLookupsLoaded(true)
      setLoadingLookups(false)
    },
    [lookupsLoaded],
  )

  const populateFormFromBook = (book: BookManagement) => {
    setFormTitle(book.title)
    setFormIsbn(book.isbn ?? '')
    setFormDescription(book.description ?? '')
    setFormPrice(String(book.price))
    setFormCategoryId(String(book.categoryId))
    setFormPublisherInput(book.publisherName ?? '')
    setPublisherDropdownOpen(false)
    setFormAuthorNames(book.authors.map((a) => a.name))
    setAuthorInput('')
    setAuthorDropdownOpen(false)
    setFormCoverUrl(book.coverImageUrl ?? '')
    setFormYear(book.publicationYear !== null ? String(book.publicationYear) : '')
    setFormPages(book.pages !== null ? String(book.pages) : '')
    setFormError(null)
  }

  const openCreateModal = () => {
    if (!isAdmin) return
    setFormTitle('')
    setFormIsbn('')
    setFormDescription('')
    setFormPrice('0')
    setFormCategoryId(categories[0] ? String(categories[0].id) : '')
    setFormPublisherInput('')
    setPublisherDropdownOpen(false)
    setFormAuthorNames([])
    setAuthorInput('')
    setAuthorDropdownOpen(false)
    setFormCoverUrl('')
    setFormYear('')
    setFormPages('')
    setFormError(null)
    setModalMode({ type: 'create' })
    void ensureLookupsLoaded()
  }

  const openEditModal = (book: BookManagement) => {
    populateFormFromBook(book)
    setModalMode({
      type: isAdmin ? 'edit_admin' : 'edit_basic',
      book,
    })
    void ensureLookupsLoaded()
  }

  const handleUploadCoverImage = async (file: File | null) => {
    if (!file) return
    setUploadingCover(true)
    setFormError(null)
    try {
      const uploaded = await uploadImage(file, 'books')
      setFormCoverUrl(uploaded.url)
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Không thể tải ảnh bìa lên.',
      )
    } finally {
      setUploadingCover(false)
    }
  }

  const addAuthorNameToForm = (rawName: string) => {
    const cleaned = collapseSpaces(rawName)
    if (!cleaned) return
    if (cleaned.length > 150) {
      setFormError('Tên tác giả tối đa 150 ký tự.')
      return
    }
    const existingCatalogMatch = authors.find(
      (a) => collapseSpaces(a.name).toLowerCase() === cleaned.toLowerCase(),
    )
    const canonicalName = existingCatalogMatch ? existingCatalogMatch.name : cleaned

    setFormAuthorNames((prev) => {
      const alreadyAdded = prev.some(
        (name) => collapseSpaces(name).toLowerCase() === canonicalName.toLowerCase(),
      )
      return alreadyAdded ? prev : [...prev, canonicalName]
    })
    setAuthorInput('')
    setAuthorDropdownOpen(false)
    setFormError(null)
  }

  const removeAuthorNameFromForm = (targetName: string) => {
    setFormAuthorNames((prev) =>
      prev.filter(
        (name) => collapseSpaces(name).toLowerCase() !== collapseSpaces(targetName).toLowerCase(),
      ),
    )
  }

  const handleAuthorKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (collapseSpaces(authorInput)) {
        addAuthorNameToForm(authorInput)
      }
    } else if (e.key === 'Escape') {
      setAuthorDropdownOpen(false)
    } else if (e.key === 'Backspace' && !authorInput && formAuthorNames.length > 0) {
      setFormAuthorNames((prev) => prev.slice(0, -1))
    }
  }

  const closeModal = () => {
    if (submitting) return
    setModalMode({ type: 'closed' })
    setAuthorDropdownOpen(false)
    setPublisherDropdownOpen(false)
    setFormError(null)
  }

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)

    if (loadingLookups || lookupError) {
      setFormError('Vui lòng tải thành công danh sách tác giả và nhà xuất bản trước khi lưu.')
      return
    }

    const trimmedTitle = formTitle.trim()
    if (!trimmedTitle) {
      setFormError('Tên sách là bắt buộc.')
      return
    }
    if (trimmedTitle.length > 255) {
      setFormError('Tên sách tối đa 255 ký tự.')
      return
    }

    const trimmedIsbn = formIsbn.trim()
    if (trimmedIsbn.length > 20) {
      setFormError('ISBN tối đa 20 ký tự.')
      return
    }

    const trimmedCover = formCoverUrl.trim()
    if (trimmedCover.length > 1000) {
      setFormError('Đường dẫn ảnh bìa tối đa 1000 ký tự.')
      return
    }

    const cleanedPublisherName = collapseSpaces(formPublisherInput)
    if (cleanedPublisherName.length > 150) {
      setFormError('Tên nhà xuất bản tối đa 150 ký tự.')
      return
    }
    const matchedPublisher = cleanedPublisherName
      ? publishers.find(
          (pub) => collapseSpaces(pub.name).toLowerCase() === cleanedPublisherName.toLowerCase(),
        )
      : undefined
    const parsedPublisherId: number | null = matchedPublisher ? matchedPublisher.id : null
    const parsedPublisherName: string | null =
      !matchedPublisher && cleanedPublisherName ? cleanedPublisherName : null

    // Include any pending text still in the author input box so users never lose typed names on submit
    const pendingAuthorName = collapseSpaces(authorInput)
    const combinedAuthorNames = [...formAuthorNames]
    if (pendingAuthorName) {
      if (pendingAuthorName.length > 150) {
        setFormError('Tên tác giả tối đa 150 ký tự.')
        return
      }
      const alreadyIncluded = combinedAuthorNames.some(
        (n) => collapseSpaces(n).toLowerCase() === pendingAuthorName.toLowerCase(),
      )
      if (!alreadyIncluded) {
        combinedAuthorNames.push(pendingAuthorName)
      }
    }

    const resolvedAuthorIds: number[] = []
    const resolvedNewAuthorNames: string[] = []
    for (const rawAuthorName of combinedAuthorNames) {
      const normalized = collapseSpaces(rawAuthorName)
      if (!normalized) continue
      const existingAuthor = authors.find(
        (a) => collapseSpaces(a.name).toLowerCase() === normalized.toLowerCase(),
      )
      if (existingAuthor) {
        if (!resolvedAuthorIds.includes(existingAuthor.id)) {
          resolvedAuthorIds.push(existingAuthor.id)
        }
      } else {
        resolvedNewAuthorNames.push(normalized)
      }
    }

    let parsedYear: number | null = null
    if (formYear.trim()) {
      const yr = Number(formYear.trim())
      if (!Number.isInteger(yr) || yr < 1000 || yr > 2100) {
        setFormError('Năm xuất bản phải từ 1000 đến 2100.')
        return
      }
      parsedYear = yr
    }

    let parsedPages: number | null = null
    if (formPages.trim()) {
      const pg = Number(formPages.trim())
      if (!Number.isInteger(pg) || pg <= 0) {
        setFormError('Số trang phải là số nguyên dương lớn hơn 0.')
        return
      }
      parsedPages = pg
    }

    const includesAdminFields = modalMode.type === 'create' || modalMode.type === 'edit_admin'
    let parsedPrice = 0
    let parsedCategoryId = 0

    if (includesAdminFields) {
      parsedPrice = Number(formPrice)
      if (!Number.isInteger(parsedPrice) || parsedPrice < 0) {
        setFormError('Giá bán phải là số nguyên >= 0.')
        return
      }
      parsedCategoryId = Number(formCategoryId)
      if (!Number.isInteger(parsedCategoryId) || parsedCategoryId <= 0) {
        setFormError('Vui lòng chọn danh mục hợp lệ.')
        return
      }
    }

    setSubmitting(true)
    try {
      const basicPayload = {
        title: trimmedTitle,
        isbn: trimmedIsbn || null,
        description: formDescription.trim() || null,
        publisherId: parsedPublisherId,
        publisherName: parsedPublisherName,
        authorIds: resolvedAuthorIds,
        authorNames: resolvedNewAuthorNames,
        coverImageUrl: trimmedCover || null,
        publicationYear: parsedYear,
        pages: parsedPages,
      }

      const createdNewLookup =
        parsedPublisherName !== null || resolvedNewAuthorNames.length > 0

      if (modalMode.type === 'create') {
        const res = await createBook({
          ...basicPayload,
          price: parsedPrice,
          categoryId: parsedCategoryId,
        })
        if (res.ok) {
          setModalMode({ type: 'closed' })
          setFeedback({
            type: 'success',
            message: `Đã tạo sách "${res.data.title}" thành công (ID: ${res.data.id}).`,
          })
          await fetchBooks()
          if (createdNewLookup) {
            void ensureLookupsLoaded(true)
          }
        } else {
          if (res.code === 'unauthorized') {
            window.location.hash = '#/login'
            return
          }
          setFormError(res.message)
        }
      } else if (modalMode.type === 'edit_admin') {
        const res = await updateBookByAdmin(modalMode.book.id, {
          ...basicPayload,
          price: parsedPrice,
          categoryId: parsedCategoryId,
        })
        if (res.ok) {
          setModalMode({ type: 'closed' })
          setFeedback({
            type: 'success',
            message: `Đã cập nhật đầy đủ thông tin sách "${res.data.title}".`,
          })
          await fetchBooks()
          if (createdNewLookup) {
            void ensureLookupsLoaded(true)
          }
        } else {
          if (res.code === 'unauthorized') {
            window.location.hash = '#/login'
            return
          }
          setFormError(res.message)
        }
      } else if (modalMode.type === 'edit_basic') {
        const res = await updateBookBasic(modalMode.book.id, basicPayload)
        if (res.ok) {
          setModalMode({ type: 'closed' })
          setFeedback({
            type: 'success',
            message: `Đã cập nhật thông tin cơ bản sách "${res.data.title}".`,
          })
          await fetchBooks()
          if (createdNewLookup) {
            void ensureLookupsLoaded(true)
          }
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

  const executeStatusChange = async (book: BookManagement, nextStatus: BookStatus) => {
    if (!isAdmin) return
    setTogglingId(book.id)
    setFeedback(null)
    try {
      const res = await updateBookStatus(book.id, { status: nextStatus })
      if (res.ok) {
        setFeedback({
          type: 'success',
          message:
            nextStatus === 'ACTIVE'
              ? `Đã kích hoạt hiển thị sách "${res.data.title}".`
              : `Đã ẩn sách "${res.data.title}" khỏi cửa hàng.`,
        })
        await fetchBooks()
      } else {
        if (res.code === 'unauthorized') {
          window.location.hash = '#/login'
          return
        }
        setFeedback({ type: 'error', message: res.message })
      }
    } finally {
      setTogglingId(null)
      setConfirmStatusBook(null)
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
              Trang quản trị sách chỉ dành cho tài khoản{' '}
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

  const isAdminForm = modalMode.type === 'create' || modalMode.type === 'edit_admin'

  return (
    <main className="flex-1 w-full bg-[#FFF8EF] py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
        {/* HEADER ROW */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#7C3AED]/10 border border-[#7C3AED]/20">
              <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" aria-hidden="true" />
              <span className="text-xs font-bold tracking-widest text-[#7C3AED] uppercase">
                {isAdmin ? 'ADMIN PORTAL' : 'STAFF PORTAL'} • QUẢN TRỊ SÁCH
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#25272B] tracking-tight">
              Quản lý kho sách
            </h1>
            <p className="text-sm text-[#25272B]/70">
              {isAdmin
                ? 'Toàn quyền xem, tạo mới, cập nhật giá/danh mục, thông tin cơ bản và ẩn/hiện sách.'
                : 'Xem danh sách quản trị và cập nhật thông tin cơ bản của sách (không sửa giá, danh mục, trạng thái).'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={fetchBooks}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl border border-[#E8DFC9] bg-white hover:border-[#3457E5] text-xs sm:text-sm font-semibold text-[#25272B] transition-colors disabled:opacity-50 cursor-pointer"
            >
              Làm mới
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer"
              >
                <span>+ Thêm sách mới</span>
              </button>
            )}
          </div>
        </div>

        {/* FILTER & SEARCH BAR */}
        <div className="bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-6">
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm theo tên sách, ISBN hoặc tác giả..."
              aria-label="Tìm kiếm sách quản trị"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B] focus:outline-hidden focus:border-[#3457E5]"
            />
          </div>

          <div className="sm:col-span-3">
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
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value as '' | BookStatus)
                setPage(1)
              }}
              aria-label="Lọc theo trạng thái"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B] focus:outline-hidden focus:border-[#3457E5]"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="ACTIVE">ACTIVE (Đang hiển thị)</option>
              <option value="HIDDEN">HIDDEN (Đã ẩn)</option>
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

        {/* LIST CONTENT */}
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
              Không thể tải danh sách sách
            </h2>
            <p className="text-sm text-[#25272B]/70">{loadError}</p>
            <button
              type="button"
              onClick={fetchBooks}
              className="px-5 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs font-bold cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        ) : books.length === 0 ? (
          <div className="bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] p-12 text-center space-y-4">
            <h2 className="text-lg font-bold text-[#25272B]">Không tìm thấy sách nào</h2>
            <p className="text-sm text-[#25272B]/65">
              Chưa có cuốn sách nào khớp với bộ lọc hiện tại.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-xs font-semibold text-[#25272B]/65">
              Tổng cộng: <span className="font-bold text-[#25272B]">{totalCount}</span> cuốn sách
            </div>

            <div className="bg-[#FFFDF9] rounded-2xl border border-[#E8DFC9] overflow-hidden shadow-2xs">
              {/* DESKTOP TABLE */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E8DFC9] bg-[#FFF8EF]/70 text-xs font-bold uppercase tracking-wider text-[#25272B]/65">
                      <th className="py-3.5 px-4">Sách & ISBN</th>
                      <th className="py-3.5 px-4">Tác giả</th>
                      <th className="py-3.5 px-4">Danh mục</th>
                      <th className="py-3.5 px-4 text-right">Giá bán</th>
                      <th className="py-3.5 px-4 text-center">Tồn kho</th>
                      <th className="py-3.5 px-4">Trạng thái</th>
                      <th className="py-3.5 px-4 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8DFC9]/70 text-sm">
                    {books.map((book) => (
                      <tr key={book.id} className="hover:bg-[#FFF8EF]/50 transition-colors">
                        <td className="py-4 px-4 max-w-[260px]">
                          <p className="font-bold text-[#25272B] line-clamp-1">{book.title}</p>
                          <p className="font-mono text-xs text-[#25272B]/60 mt-0.5">
                            {book.isbn ? `ISBN: ${book.isbn}` : `ID #${book.id}`}
                          </p>
                        </td>
                        <td className="py-4 px-4 text-xs text-[#25272B]/80">
                          {book.authors.length > 0
                            ? book.authors.map((a) => a.name).join(', ')
                            : '—'}
                        </td>
                        <td className="py-4 px-4 text-xs font-semibold text-[#3457E5]">
                          {book.categoryName}
                        </td>
                        <td className="py-4 px-4 text-right font-bold text-[#25272B]">
                          {formatPriceVnd(book.price)}
                        </td>
                        <td className="py-4 px-4 text-center text-xs">
                          <span className="font-bold text-[#25272B]">
                            {book.availableStock}
                          </span>
                          <span className="block text-[11px] text-[#25272B]/55">
                            Kho: {book.quantityOnHand} / Giữ: {book.quantityReserved}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                              book.status === 'ACTIVE'
                                ? 'bg-[#B9DDCC]/40 text-[#1B4332] border-[#2D6A4F]/25'
                                : 'bg-slate-100 text-[#25272B]/60 border-[#E8DFC9]'
                            }`}
                          >
                            {book.status}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleOpenDetail(book.id)}
                              disabled={loadingDetail}
                              className="px-2.5 py-1.5 rounded-lg border border-[#E8DFC9] bg-white hover:border-[#3457E5] text-xs font-bold text-[#25272B] cursor-pointer"
                            >
                              Xem
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(book)}
                              className="px-2.5 py-1.5 rounded-lg border border-[#E8DFC9] bg-white hover:border-[#3457E5] hover:text-[#3457E5] text-xs font-bold text-[#25272B] cursor-pointer"
                            >
                              {isAdmin ? 'Sửa' : 'Sửa cơ bản'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewEditorBook({
                                  id: book.id,
                                  title: book.title,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-[#3457E5]/35 bg-[#3457E5]/5 hover:bg-[#3457E5]/15 text-xs font-bold text-[#3457E5] cursor-pointer"
                            >
                              Đọc thử
                              {(book.previewPageCount ?? 0) > 0
                                ? ` (${book.previewPageCount})`
                                : ''}
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmStatusBook({
                                    book,
                                    nextStatus: book.status === 'ACTIVE' ? 'HIDDEN' : 'ACTIVE',
                                  })
                                }
                                disabled={togglingId === book.id}
                                className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer disabled:opacity-50 ${
                                  book.status === 'ACTIVE'
                                    ? 'border-[#F4775B]/35 bg-[#F4775B]/10 text-[#C0421F]'
                                    : 'border-[#2D6A4F]/30 bg-[#B9DDCC]/35 text-[#1B4332]'
                                }`}
                              >
                                {book.status === 'ACTIVE' ? 'Ẩn' : 'Hiện'}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* MOBILE & TABLET CARDS */}
              <div className="lg:hidden divide-y divide-[#E8DFC9]">
                {books.map((book) => (
                  <div key={book.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-[#25272B]">{book.title}</h3>
                        <p className="font-mono text-xs text-[#25272B]/60">
                          {book.isbn || `ID #${book.id}`} • {book.categoryName}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                          book.status === 'ACTIVE'
                            ? 'bg-[#B9DDCC]/40 text-[#1B4332] border-[#2D6A4F]/25'
                            : 'bg-slate-100 text-[#25272B]/60 border-[#E8DFC9]'
                        }`}
                      >
                        {book.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#25272B]/75">
                      <span className="font-bold text-sm text-[#25272B]">
                        {formatPriceVnd(book.price)}
                      </span>
                      <span>
                        Khả dụng: <strong>{book.availableStock}</strong> (Kho: {book.quantityOnHand} / Giữ: {book.quantityReserved})
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleOpenDetail(book.id)}
                        className="flex-1 py-2 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold text-[#25272B] cursor-pointer"
                      >
                        Xem
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(book)}
                        className="flex-1 py-2 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold text-[#25272B] cursor-pointer"
                      >
                        {isAdmin ? 'Sửa' : 'Sửa cơ bản'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewEditorBook({
                            id: book.id,
                            title: book.title,
                          })
                        }
                        className="flex-1 py-2 rounded-xl border border-[#3457E5]/35 bg-[#3457E5]/5 text-xs font-bold text-[#3457E5] cursor-pointer"
                      >
                        Đọc thử
                        {(book.previewPageCount ?? 0) > 0
                          ? ` (${book.previewPageCount})`
                          : ''}
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmStatusBook({
                              book,
                              nextStatus: book.status === 'ACTIVE' ? 'HIDDEN' : 'ACTIVE',
                            })
                          }
                          className={`flex-1 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                            book.status === 'ACTIVE'
                              ? 'border-[#F4775B]/35 bg-[#F4775B]/10 text-[#C0421F]'
                              : 'border-[#2D6A4F]/30 bg-[#B9DDCC]/35 text-[#1B4332]'
                          }`}
                        >
                          {book.status === 'ACTIVE' ? 'Ẩn' : 'Hiện'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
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

      {/* DETAIL VIEW MODAL */}
      {detailBook && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="book-detail-modal-title"
        >
          <div className="w-full max-w-2xl bg-[#FFFDF9] rounded-3xl border border-[#E8DFC9] p-6 sm:p-7 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#3457E5]">
                  {detailBook.categoryName} • {detailBook.status}
                </span>
                <h2 id="book-detail-modal-title" className="text-xl font-black text-[#25272B] mt-1">
                  {detailBook.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailBook(null)}
                className="p-1.5 rounded-lg text-[#25272B]/60 hover:text-[#25272B] cursor-pointer"
                aria-label="Đóng chi tiết"
              >
                ✕
              </button>
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-[#FFF8EF] p-4 rounded-2xl border border-[#E8DFC9] text-xs">
              <div>
                <dt className="text-[#25272B]/55 font-bold uppercase">ISBN</dt>
                <dd className="font-mono font-bold text-[#25272B] mt-0.5">{detailBook.isbn || '—'}</dd>
              </div>
              <div>
                <dt className="text-[#25272B]/55 font-bold uppercase">Giá bán</dt>
                <dd className="font-bold text-[#25272B] mt-0.5">{formatPriceVnd(detailBook.price)}</dd>
              </div>
              <div>
                <dt className="text-[#25272B]/55 font-bold uppercase">Nhà xuất bản</dt>
                <dd className="font-bold text-[#25272B] mt-0.5">{detailBook.publisherName || '—'}</dd>
              </div>
              <div>
                <dt className="text-[#25272B]/55 font-bold uppercase">Năm XB / Số trang</dt>
                <dd className="font-bold text-[#25272B] mt-0.5">
                  {detailBook.publicationYear ?? '—'} / {detailBook.pages ?? '—'} trang
                </dd>
              </div>
              <div>
                <dt className="text-[#25272B]/55 font-bold uppercase">Tồn kho (OnHand / Reserved)</dt>
                <dd className="font-bold text-[#25272B] mt-0.5">
                  {detailBook.quantityOnHand} / {detailBook.quantityReserved} (Khả dụng: {detailBook.availableStock})
                </dd>
              </div>
              <div>
                <dt className="text-[#25272B]/55 font-bold uppercase">Cập nhật lần cuối</dt>
                <dd className="font-bold text-[#25272B] mt-0.5">{formatDate(detailBook.updatedAt)}</dd>
              </div>
            </dl>

            <div className="space-y-1">
              <p className="text-xs font-bold uppercase text-[#25272B]/60">Tác giả</p>
              <p className="text-sm font-semibold text-[#25272B]">
                {detailBook.authors.length > 0
                  ? detailBook.authors.map((a) => `${a.name} (#${a.id})`).join(', ')
                  : 'Chưa gắn tác giả'}
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-bold uppercase text-[#25272B]/60">Mô tả</p>
              <p className="text-sm text-[#25272B]/80 leading-relaxed">
                {detailBook.description || 'Chưa có mô tả.'}
              </p>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setDetailBook(null)}
                className="px-5 py-2.5 rounded-xl bg-[#3457E5] text-white text-xs font-bold cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT MODAL */}
      {modalMode.type !== 'closed' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="book-form-modal-title"
        >
          <div className="w-full max-w-2xl bg-[#FFFDF9] rounded-3xl border border-[#E8DFC9] p-6 sm:p-7 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 id="book-form-modal-title" className="text-xl font-black text-[#25272B]">
                {modalMode.type === 'create'
                  ? 'Thêm sách mới (Admin)'
                  : modalMode.type === 'edit_admin'
                    ? 'Chỉnh sửa sách đầy đủ (Admin)'
                    : 'Chỉnh sửa thông tin cơ bản (Staff)'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                className="p-1.5 rounded-lg text-[#25272B]/60 hover:text-[#25272B] cursor-pointer"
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="book-title" className="block text-xs font-bold uppercase text-[#25272B]/80">
                    Tiêu đề sách <span className="text-[#F4775B]">*</span>
                  </label>
                  <input
                    id="book-title"
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    maxLength={255}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="book-isbn" className="block text-xs font-bold uppercase text-[#25272B]/80">
                    ISBN
                  </label>
                  <input
                    id="book-isbn"
                    type="text"
                    value={formIsbn}
                    onChange={(e) => setFormIsbn(e.target.value)}
                    maxLength={20}
                    placeholder="Ví dụ: 9786041140783"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm font-mono text-[#25272B]"
                  />
                </div>

                {isAdminForm && (
                  <>
                    <div className="space-y-1.5">
                      <label htmlFor="book-price" className="block text-xs font-bold uppercase text-[#25272B]/80">
                        Giá bán (VNĐ) <span className="text-[#F4775B]">*</span>
                      </label>
                      <input
                        id="book-price"
                        type="number"
                        min={0}
                        value={formPrice}
                        onChange={(e) => setFormPrice(e.target.value)}
                        required
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B]"
                      />
                    </div>

                    <div className="sm:col-span-2 space-y-1.5">
                      <label htmlFor="book-category" className="block text-xs font-bold uppercase text-[#25272B]/80">
                        Danh mục <span className="text-[#F4775B]">*</span>
                      </label>
                      <select
                        id="book-category"
                        value={formCategoryId}
                        onChange={(e) => setFormCategoryId(e.target.value)}
                        required
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B]"
                      >
                        <option value="">-- Chọn danh mục --</option>
                        {categories.map((cat) => (
                          <option key={cat.id} value={String(cat.id)}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                <div className="sm:col-span-2 space-y-1.5 relative">
                  <label
                    htmlFor="book-publisher"
                    className="block text-xs font-bold uppercase text-[#25272B]/80"
                  >
                    Nhà xuất bản (gõ để tìm gợi ý hoặc nhập mới)
                  </label>
                  <div className="relative">
                    <input
                      id="book-publisher"
                      type="text"
                      maxLength={150}
                      autoComplete="off"
                      value={formPublisherInput}
                      disabled={loadingLookups || Boolean(lookupError)}
                      onFocus={() => setPublisherDropdownOpen(true)}
                      onBlur={() => {
                        setTimeout(() => setPublisherDropdownOpen(false), 150)
                      }}
                      onChange={(e) => {
                        setFormPublisherInput(e.target.value)
                        setPublisherDropdownOpen(true)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setPublisherDropdownOpen(false)
                      }}
                      placeholder="VD: NXB Trẻ, NXB Kim Đồng..."
                      className="w-full px-3.5 py-2.5 pr-9 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B] disabled:opacity-60"
                    />
                    {formPublisherInput && !loadingLookups && (
                      <button
                        type="button"
                        onClick={() => {
                          setFormPublisherInput('')
                          setPublisherDropdownOpen(false)
                        }}
                        aria-label="Xóa nhà xuất bản"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#25272B]/50 hover:text-[#C0421F] px-1 cursor-pointer"
                      >
                        &times;
                      </button>
                    )}
                  </div>

                  {publisherDropdownOpen && !loadingLookups && !lookupError && (() => {
                    const queryNorm = normalizeSearchText(formPublisherInput)
                    const cleanedTyped = collapseSpaces(formPublisherInput)
                    const filteredPublishers = publishers
                      .filter((pub) =>
                        !queryNorm || normalizeSearchText(pub.name).includes(queryNorm),
                      )
                      .slice(0, 8)
                    const exactMatch = publishers.some(
                      (pub) =>
                        collapseSpaces(pub.name).toLowerCase() === cleanedTyped.toLowerCase(),
                    )
                    if (filteredPublishers.length === 0 && !cleanedTyped) return null
                    return (
                      <div
                        role="listbox"
                        aria-label="Gợi ý nhà xuất bản"
                        className="absolute z-20 left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-xl bg-white border border-[#E8DFC9] shadow-lg py-1"
                      >
                        {filteredPublishers.map((pub) => (
                          <button
                            key={pub.id}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setFormPublisherInput(pub.name)
                              setPublisherDropdownOpen(false)
                            }}
                            className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#25272B] hover:bg-[#3457E5]/10 hover:text-[#3457E5] flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span className="truncate">{pub.name}</span>
                            <span className="text-[10px] font-medium text-[#25272B]/50 shrink-0">
                              Đã có
                            </span>
                          </button>
                        ))}
                        {cleanedTyped && !exactMatch && (
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setFormPublisherInput(cleanedTyped)
                              setPublisherDropdownOpen(false)
                            }}
                            className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#15803D] bg-[#ECFDF5]/60 hover:bg-[#ECFDF5] border-t border-[#E8DFC9] flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span className="truncate">+ Tạo NXB mới: &ldquo;{cleanedTyped}&rdquo;</span>
                            <span className="text-[10px] font-bold uppercase shrink-0">Mới</span>
                          </button>
                        )}
                      </div>
                    )
                  })()}
                </div>

                <div className="sm:col-span-2 space-y-2 relative">
                  <label
                    htmlFor="book-author-input"
                    className="block text-xs font-bold uppercase text-[#25272B]/80"
                  >
                    Tác giả (gõ tên để nhận gợi ý hoặc nhấn Enter thêm tác giả mới)
                  </label>
                  {loadingLookups ? (
                    <div className="p-3 rounded-xl bg-white border border-[#E8DFC9] text-xs text-[#25272B]/65 animate-pulse">
                      Đang tải danh sách tác giả và nhà xuất bản...
                    </div>
                  ) : lookupError ? (
                    <div
                      role="alert"
                      className="p-3 rounded-xl bg-[#F4775B]/15 border border-[#F4775B]/35 text-xs text-[#C0421F] flex items-center justify-between gap-3"
                    >
                      <span>{lookupError}</span>
                      <button
                        type="button"
                        onClick={() => void ensureLookupsLoaded(true)}
                        className="shrink-0 px-3 py-1 rounded-lg bg-[#3457E5] text-white font-bold cursor-pointer"
                      >
                        Thử lại
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Selected / Added Author Chips */}
                      {formAuthorNames.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {formAuthorNames.map((name) => {
                            const isExisting = authors.some(
                              (a) =>
                                collapseSpaces(a.name).toLowerCase() ===
                                collapseSpaces(name).toLowerCase(),
                            )
                            return (
                              <span
                                key={name}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${
                                  isExisting
                                    ? 'bg-[#3457E5]/10 border-[#3457E5]/35 text-[#3457E5]'
                                    : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                                }`}
                              >
                                <span>{name}</span>
                                {!isExisting && (
                                  <span className="text-[10px] font-bold uppercase px-1 rounded bg-[#15803D]/15">
                                    Mới
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => removeAuthorNameFromForm(name)}
                                  aria-label={`Bỏ tác giả ${name}`}
                                  className="ml-0.5 hover:text-[#C0421F] font-bold cursor-pointer"
                                >
                                  &times;
                                </button>
                              </span>
                            )
                          })}
                        </div>
                      )}

                      {/* Type-to-suggest Author Input */}
                      <div className="flex gap-2">
                        <input
                          id="book-author-input"
                          type="text"
                          maxLength={150}
                          autoComplete="off"
                          value={authorInput}
                          onFocus={() => setAuthorDropdownOpen(true)}
                          onBlur={() => {
                            setTimeout(() => setAuthorDropdownOpen(false), 150)
                          }}
                          onChange={(e) => {
                            setAuthorInput(e.target.value)
                            setAuthorDropdownOpen(true)
                          }}
                          onKeyDown={handleAuthorKeyDown}
                          placeholder="Gõ tên tác giả (VD: Nguyễn Nhật Ánh, Dale Carnegie)..."
                          className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B]"
                        />
                        <button
                          type="button"
                          onClick={() => addAuthorNameToForm(authorInput)}
                          disabled={!collapseSpaces(authorInput)}
                          className="px-4 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2845C7] disabled:opacity-45 text-white text-xs font-bold shrink-0 cursor-pointer transition-colors"
                        >
                          + Thêm
                        </button>
                      </div>

                      {/* Autocomplete Suggestions Dropdown */}
                      {authorDropdownOpen && (() => {
                        const queryNorm = normalizeSearchText(authorInput)
                        const cleanedTyped = collapseSpaces(authorInput)
                        const selectedLower = new Set(
                          formAuthorNames.map((n) => collapseSpaces(n).toLowerCase()),
                        )
                        const suggestions = authors
                          .filter(
                            (a) =>
                              !selectedLower.has(collapseSpaces(a.name).toLowerCase()) &&
                              (!queryNorm || normalizeSearchText(a.name).includes(queryNorm)),
                          )
                          .slice(0, 8)
                        const exactExistingOrSelected =
                          selectedLower.has(cleanedTyped.toLowerCase()) ||
                          authors.some(
                            (a) =>
                              collapseSpaces(a.name).toLowerCase() ===
                              cleanedTyped.toLowerCase(),
                          )

                        if (suggestions.length === 0 && (!cleanedTyped || exactExistingOrSelected)) {
                          return null
                        }

                        return (
                          <div
                            role="listbox"
                            aria-label="Gợi ý tác giả"
                            className="absolute z-20 left-0 right-0 mt-1 max-h-52 overflow-y-auto rounded-xl bg-white border border-[#E8DFC9] shadow-lg py-1"
                          >
                            {suggestions.map((author) => (
                              <button
                                key={author.id}
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => addAuthorNameToForm(author.name)}
                                className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#25272B] hover:bg-[#3457E5]/10 hover:text-[#3457E5] flex items-center justify-between gap-2 cursor-pointer"
                              >
                                <span className="truncate">{author.name}</span>
                                <span className="text-[10px] font-medium text-[#25272B]/50 shrink-0">
                                  Tác giả đã có
                                </span>
                              </button>
                            ))}
                            {cleanedTyped && !exactExistingOrSelected && (
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => addAuthorNameToForm(cleanedTyped)}
                                className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#15803D] bg-[#ECFDF5]/60 hover:bg-[#ECFDF5] border-t border-[#E8DFC9] flex items-center justify-between gap-2 cursor-pointer"
                              >
                                <span className="truncate">
                                  + Thêm tác giả mới: &ldquo;{cleanedTyped}&rdquo;
                                </span>
                                <span className="text-[10px] font-bold uppercase shrink-0">Mới</span>
                              </button>
                            )}
                          </div>
                        )
                      })()}
                    </>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="book-year" className="block text-xs font-bold uppercase text-[#25272B]/80">
                    Năm xuất bản
                  </label>
                  <input
                    id="book-year"
                    type="number"
                    min={1000}
                    max={2100}
                    value={formYear}
                    onChange={(e) => setFormYear(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="book-pages" className="block text-xs font-bold uppercase text-[#25272B]/80">
                    Số trang
                  </label>
                  <input
                    id="book-pages"
                    type="number"
                    min={1}
                    value={formPages}
                    onChange={(e) => setFormPages(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B]"
                  />
                </div>

                <div className="sm:col-span-2 space-y-2">
                  <label htmlFor="book-cover" className="block text-xs font-bold uppercase text-[#25272B]/80">
                    Ảnh bìa sách (tải file lên hoặc nhập URL)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      id="book-cover"
                      type="text"
                      value={formCoverUrl}
                      onChange={(e) => setFormCoverUrl(e.target.value)}
                      maxLength={1000}
                      placeholder="Tải ảnh lên từ máy hoặc dán URL ảnh bìa..."
                      className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B]"
                    />
                    <label className="px-4 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs font-bold cursor-pointer shrink-0">
                      {uploadingCover ? 'Đang tải...' : 'Tải ảnh bìa'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        disabled={uploadingCover || submitting}
                        onChange={(e) => {
                          const selected = e.target.files?.[0] ?? null
                          e.target.value = ''
                          void handleUploadCoverImage(selected)
                        }}
                      />
                    </label>
                  </div>
                  {formCoverUrl.trim() && (
                    <div className="flex items-center gap-3 pt-1">
                      <img
                        src={resolveMediaUrl(formCoverUrl)}
                        alt="Xem trước ảnh bìa"
                        className="h-24 w-16 object-cover rounded-lg border border-[#E8DFC9] bg-[#FAF6EE]"
                      />
                      <button
                        type="button"
                        onClick={() => setFormCoverUrl('')}
                        className="px-3 py-1.5 rounded-lg border border-[#E8DFC9] bg-white text-xs font-bold text-[#C0421F] cursor-pointer"
                      >
                        Xóa ảnh bìa
                      </button>
                    </div>
                  )}
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="book-description" className="block text-xs font-bold uppercase text-[#25272B]/80">
                    Mô tả
                  </label>
                  <textarea
                    id="book-description"
                    rows={3}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E8DFC9] text-sm text-[#25272B]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold text-[#25272B] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting || loadingLookups || Boolean(lookupError)}
                  className="px-5 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? 'Đang lưu...'
                    : modalMode.type === 'create'
                      ? 'Tạo sách'
                      : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BOOK PREVIEW PAGES EDITOR MODAL */}
      {previewEditorBook && (
        <BookPreviewEditorModal
          bookId={previewEditorBook.id}
          bookTitle={previewEditorBook.title}
          onClose={() => setPreviewEditorBook(null)}
          onSaved={(pageCount) => {
            const savedTitle = previewEditorBook.title
            const savedId = previewEditorBook.id
            setPreviewEditorBook(null)
            setBooks((prev) =>
              prev.map((item) =>
                item.id === savedId
                  ? {
                      ...item,
                      hasPreview: pageCount > 0,
                      previewPageCount: pageCount,
                    }
                  : item,
              ),
            )
            setFeedback({
              type: 'success',
              message: `Đã lưu ${pageCount} trang đọc thử cho sách "${savedTitle}".`,
            })
          }}
        />
      )}

      {/* CONFIRM STATUS MODAL (ADMIN ONLY) */}
      {confirmStatusBook && isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-book-status-title"
        >
          <div className="w-full max-w-md bg-[#FFFDF9] rounded-3xl border border-[#E8DFC9] p-6 sm:p-7 space-y-5 shadow-xl">
            <div className="space-y-2">
              <h2 id="confirm-book-status-title" className="text-lg font-black text-[#25272B]">
                {confirmStatusBook.nextStatus === 'HIDDEN'
                  ? 'Xác nhận ẩn sách'
                  : 'Xác nhận hiển thị lại sách'}
              </h2>
              <p className="text-sm text-[#25272B]/75 leading-relaxed">
                Bạn có chắc chắn muốn chuyển trạng thái sách{' '}
                <span className="font-bold text-[#25272B]">"{confirmStatusBook.book.title}"</span>{' '}
                sang <span className="font-mono font-bold">{confirmStatusBook.nextStatus}</span>?
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmStatusBook(null)}
                disabled={togglingId === confirmStatusBook.book.id}
                className="px-4 py-2.5 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold text-[#25272B] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() =>
                  void executeStatusChange(confirmStatusBook.book, confirmStatusBook.nextStatus)
                }
                disabled={togglingId === confirmStatusBook.book.id}
                className={`px-5 py-2.5 rounded-xl text-white text-xs font-bold disabled:opacity-50 cursor-pointer ${
                  confirmStatusBook.nextStatus === 'HIDDEN'
                    ? 'bg-[#C0421F] hover:bg-[#A03417]'
                    : 'bg-[#2D6A4F] hover:bg-[#1B4332]'
                }`}
              >
                {togglingId === confirmStatusBook.book.id ? 'Đang xử lý...' : 'Xác nhận'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
