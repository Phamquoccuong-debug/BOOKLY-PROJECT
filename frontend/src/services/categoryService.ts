/**
 * categoryService.ts
 *
 * API client for BOOKLY Category endpoints (Public Storefront & Admin Management).
 * Uses HttpOnly Cookie authentication (credentials: 'include') and CSRF protection
 * via X-CSRF-TOKEN for state-changing requests (POST, PUT, PATCH).
 */

import { API_BASE_URL } from '../config/api'
import { fetchCsrfToken } from './authService'
import type {
  CategoryErrorCode,
  CategoryManagement,
  CategoryResponse,
  CategoryServiceResult,
  CreateCategoryPayload,
  UpdateCategoryPayload,
  UpdateCategoryStatusPayload,
} from '../types/category'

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

async function handleErrorResponse<T>(res: Response): Promise<CategoryServiceResult<T>> {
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
        'Dữ liệu danh mục không hợp lệ. Vui lòng kiểm tra lại.',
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
      message: 'Bạn không có quyền thực hiện thao tác quản trị danh mục.',
    }
  }

  if (res.status === 404) {
    return {
      ok: false,
      status: 404,
      code: 'not_found',
      message: serverMessage || 'Không tìm thấy danh mục yêu cầu.',
    }
  }

  if (res.status === 409) {
    return {
      ok: false,
      status: 409,
      code: 'slug_conflict',
      message: serverMessage || 'Slug danh mục đã tồn tại trong hệ thống.',
    }
  }

  const code: CategoryErrorCode = 'server_error'
  return {
    ok: false,
    status: res.status,
    code,
    message: serverMessage || `Lỗi máy chủ (${res.status}). Vui lòng thử lại sau.`,
  }
}

async function sendMutatingRequest<T>(
  url: string,
  method: 'POST' | 'PUT' | 'PATCH',
  body: unknown,
): Promise<CategoryServiceResult<T>> {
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

    return await handleErrorResponse<T>(res)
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

export async function getActiveCategories(): Promise<CategoryServiceResult<CategoryResponse[]>> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/categories`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
    })

    if (res.ok) {
      const data = (await res.json()) as CategoryResponse[]
      return { ok: true, data }
    }

    return await handleErrorResponse<CategoryResponse[]>(res)
  } catch (error) {
    console.error('Network error while fetching active categories:', error)
    return {
      ok: false,
      status: 0,
      code: 'network_error',
      message: 'Không thể tải danh sách thể loại từ máy chủ.',
    }
  }
}

// ─── Admin Management API ─────────────────────────────────────────────────────

export async function getAllCategoriesForAdmin(): Promise<
  CategoryServiceResult<CategoryManagement[]>
> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/categories`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
    })

    if (res.ok) {
      const data = (await res.json()) as CategoryManagement[]
      return { ok: true, data }
    }

    return await handleErrorResponse<CategoryManagement[]>(res)
  } catch (error) {
    console.error('Network error while fetching admin categories:', error)
    return {
      ok: false,
      status: 0,
      code: 'network_error',
      message: 'Không thể kết nối đến máy chủ để tải danh sách quản trị danh mục.',
    }
  }
}

export async function createCategory(
  payload: CreateCategoryPayload,
): Promise<CategoryServiceResult<CategoryManagement>> {
  return sendMutatingRequest<CategoryManagement>(`${API_BASE_URL}/api/admin/categories`, 'POST', {
    name: payload.name,
    slug: payload.slug?.trim() ? payload.slug.trim() : null,
  })
}

export async function updateCategory(
  id: number,
  payload: UpdateCategoryPayload,
): Promise<CategoryServiceResult<CategoryManagement>> {
  return sendMutatingRequest<CategoryManagement>(
    `${API_BASE_URL}/api/admin/categories/${id}`,
    'PUT',
    {
      name: payload.name,
      slug: payload.slug,
    },
  )
}

export async function updateCategoryStatus(
  id: number,
  payload: UpdateCategoryStatusPayload,
): Promise<CategoryServiceResult<CategoryManagement>> {
  return sendMutatingRequest<CategoryManagement>(
    `${API_BASE_URL}/api/admin/categories/${id}/status`,
    'PATCH',
    {
      isActive: payload.isActive,
    },
  )
}
