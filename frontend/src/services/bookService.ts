/**
 * bookService.ts
 *
 * API client for BOOKLY Book endpoints:
 * - Public Storefront: GET /api/books, GET /api/books/{id}
 * - Admin & Staff Management: GET/POST/PUT/PATCH /api/admin/books*
 * Uses HttpOnly Cookie authentication (credentials: 'include') and CSRF protection
 * via X-CSRF-TOKEN for state-changing requests.
 */

import { API_BASE_URL } from '../config/api'
import { fetchCsrfToken } from './authService'
import type {
  AdminBookQueryParams,
  AuthorSummary,
  BookDetail,
  BookListItem,
  BookManagement,
  BookQueryParams,
  BookServiceResult,
  CreateBookPayload,
  PagedResult,
  PublisherSummary,
  UpdateBookAdminPayload,
  UpdateBookBasicPayload,
  UpdateBookStatusPayload,
} from '../types/book'

export function formatPriceVnd(price: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(price)} ₫`
}

function extractValidationErrors(errorJson: Record<string, unknown> | null): string[] {
  const errorList: string[] = []
  const rawErrors = errorJson?.errors
  if (!rawErrors) return errorList

  if (Array.isArray(rawErrors)) {
    for (const item of rawErrors) {
      if (typeof item === 'string') errorList.push(item)
    }
  } else if (typeof rawErrors === 'object') {
    for (const key of Object.keys(rawErrors as Record<string, unknown>)) {
      const msgs = (rawErrors as Record<string, unknown>)[key]
      if (Array.isArray(msgs)) {
        for (const msg of msgs) {
          if (typeof msg === 'string') errorList.push(msg)
        }
      } else if (typeof msgs === 'string') {
        errorList.push(msgs)
      }
    }
  }

  return errorList
}

async function handleBookErrorResponse<T>(res: Response): Promise<BookServiceResult<T>> {
  const errorJson = (await res.json().catch(() => null)) as Record<string, unknown> | null
  const serverMessage = typeof errorJson?.message === 'string' ? errorJson.message : undefined

  if (res.status === 400) {
    const errors = extractValidationErrors(errorJson)
    return {
      ok: false,
      status: 400,
      code: 'validation_error',
      message:
        serverMessage ||
        errors[0] ||
        'Dữ liệu sách không hợp lệ hoặc thiếu mã bảo mật CSRF.',
      errors: errors.length > 0 ? errors : undefined,
    }
  }

  if (res.status === 401) {
    return {
      ok: false,
      status: 401,
      code: 'unauthorized',
      message: 'Phiên đăng nhập đã hết hạn hoặc bạn chưa đăng nhập.',
    }
  }

  if (res.status === 403) {
    return {
      ok: false,
      status: 403,
      code: 'forbidden',
      message: 'Bạn không có quyền thực hiện thao tác quản trị sách này.',
    }
  }

  if (res.status === 404) {
    return {
      ok: false,
      status: 404,
      code: 'not_found',
      message: serverMessage || 'Không tìm thấy cuốn sách yêu cầu.',
    }
  }

  if (res.status === 409) {
    return {
      ok: false,
      status: 409,
      code: 'isbn_conflict',
      message: serverMessage || 'Mã ISBN đã tồn tại trong hệ thống.',
    }
  }

  return {
    ok: false,
    status: res.status,
    code: 'server_error',
    message: serverMessage || `Lỗi máy chủ (${res.status}). Vui lòng thử lại sau.`,
  }
}

async function sendBookGetRequest<T>(
  url: string,
  networkErrorMessage: string,
): Promise<BookServiceResult<T>> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
    })

    if (res.ok) {
      const data = (await res.json()) as T
      return { ok: true, data }
    }

    return await handleBookErrorResponse<T>(res)
  } catch (error) {
    console.error(`Network error during GET ${url}:`, error)
    return {
      ok: false,
      status: 0,
      code: 'network_error',
      message: networkErrorMessage,
    }
  }
}

async function sendBookMutatingRequest<T>(
  url: string,
  method: 'POST' | 'PUT' | 'PATCH',
  body: unknown,
): Promise<BookServiceResult<T>> {
  try {
    const csrfData = await fetchCsrfToken()
    if (!csrfData || !csrfData.csrfToken) {
      return {
        ok: false,
        status: 0,
        code: 'csrf_error',
        message: 'Không thể lấy mã bảo mật CSRF từ máy chủ. Vui lòng thử lại.',
      }
    }

    const headerName = csrfData.headerName || 'X-CSRF-TOKEN'

    const res = await fetch(url, {
      method,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        [headerName]: csrfData.csrfToken,
      },
      body: JSON.stringify(body),
    })

    if (res.ok) {
      const data = (await res.json()) as T
      return { ok: true, data }
    }

    return await handleBookErrorResponse<T>(res)
  } catch (error) {
    console.error(`Network error during ${method} ${url}:`, error)
    return {
      ok: false,
      status: 0,
      code: 'network_error',
      message: 'Không thể kết nối đến máy chủ backend. Vui lòng kiểm tra kết nối mạng.',
    }
  }
}

// ─── Public Storefront API ────────────────────────────────────────────────────

export async function getPublicBooks(
  params?: BookQueryParams,
): Promise<BookServiceResult<PagedResult<BookListItem>>> {
  const query = new URLSearchParams()

  if (params?.search?.trim()) query.set('search', params.search.trim())
  if (params?.categoryId !== undefined) query.set('categoryId', String(params.categoryId))
  if (params?.categorySlug?.trim()) query.set('categorySlug', params.categorySlug.trim())
  if (params?.sort) query.set('sort', params.sort)
  if (params?.page !== undefined) query.set('page', String(params.page))
  if (params?.pageSize !== undefined) query.set('pageSize', String(params.pageSize))

  const qs = query.toString()
  return sendBookGetRequest<PagedResult<BookListItem>>(
    `${API_BASE_URL}/api/books${qs ? `?${qs}` : ''}`,
    'Không thể kết nối đến máy chủ backend để tải danh sách sách.',
  )
}

export async function getPublicBookById(
  id: number,
): Promise<BookServiceResult<BookDetail>> {
  return sendBookGetRequest<BookDetail>(
    `${API_BASE_URL}/api/books/${id}`,
    'Không thể kết nối đến máy chủ backend để tải thông tin sách.',
  )
}

// ─── Admin & Staff Management API ─────────────────────────────────────────────

export async function getAdminBooks(
  params?: AdminBookQueryParams,
): Promise<BookServiceResult<PagedResult<BookManagement>>> {
  const query = new URLSearchParams()

  if (params?.search?.trim()) query.set('search', params.search.trim())
  if (params?.categoryId !== undefined) query.set('categoryId', String(params.categoryId))
  if (params?.status) query.set('status', params.status)
  if (params?.page !== undefined) query.set('page', String(params.page))
  if (params?.pageSize !== undefined) query.set('pageSize', String(params.pageSize))

  const qs = query.toString()
  return sendBookGetRequest<PagedResult<BookManagement>>(
    `${API_BASE_URL}/api/admin/books${qs ? `?${qs}` : ''}`,
    'Không thể kết nối đến máy chủ để tải danh sách quản trị sách.',
  )
}

export async function getAdminBookById(
  id: number,
): Promise<BookServiceResult<BookManagement>> {
  return sendBookGetRequest<BookManagement>(
    `${API_BASE_URL}/api/admin/books/${id}`,
    'Không thể kết nối đến máy chủ để tải chi tiết sách.',
  )
}

export async function createBook(
  payload: CreateBookPayload,
): Promise<BookServiceResult<BookManagement>> {
  return sendBookMutatingRequest<BookManagement>(
    `${API_BASE_URL}/api/admin/books`,
    'POST',
    payload,
  )
}

export async function updateBookBasic(
  id: number,
  payload: UpdateBookBasicPayload,
): Promise<BookServiceResult<BookManagement>> {
  return sendBookMutatingRequest<BookManagement>(
    `${API_BASE_URL}/api/admin/books/${id}/basic`,
    'PUT',
    payload,
  )
}

export async function updateBookByAdmin(
  id: number,
  payload: UpdateBookAdminPayload,
): Promise<BookServiceResult<BookManagement>> {
  return sendBookMutatingRequest<BookManagement>(
    `${API_BASE_URL}/api/admin/books/${id}`,
    'PUT',
    payload,
  )
}

export async function getAuthors(): Promise<BookServiceResult<AuthorSummary[]>> {
  return sendBookGetRequest<AuthorSummary[]>(
    `${API_BASE_URL}/api/authors`,
    'Không thể kết nối đến máy chủ để tải danh sách tác giả.',
  )
}

export async function getPublishers(): Promise<BookServiceResult<PublisherSummary[]>> {
  return sendBookGetRequest<PublisherSummary[]>(
    `${API_BASE_URL}/api/publishers`,
    'Không thể kết nối đến máy chủ để tải danh sách nhà xuất bản.',
  )
}

export async function updateBookStatus(
  id: number,
  payload: UpdateBookStatusPayload,
): Promise<BookServiceResult<BookManagement>> {
  return sendBookMutatingRequest<BookManagement>(
    `${API_BASE_URL}/api/admin/books/${id}/status`,
    'PATCH',
    payload,
  )
}
