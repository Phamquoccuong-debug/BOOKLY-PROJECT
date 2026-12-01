/**
 * inventoryService.ts
 *
 * API client for BOOKLY Admin/Staff Inventory endpoints (/api/admin/inventory*).
 * Uses HttpOnly Cookie authentication (credentials: 'include') and CSRF protection
 * via X-CSRF-TOKEN for state-changing requests (POST, PATCH).
 */

import { API_BASE_URL } from '../config/api'
import { fetchCsrfToken } from './authService'
import type { PagedResult } from '../types/book'
import type {
  AdjustInventoryPayload,
  ImportInventoryPayload,
  InventoryItem,
  InventoryLog,
  InventoryQueryParams,
  InventoryServiceResult,
  UpdateLowStockThresholdPayload,
} from '../types/inventory'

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

async function handleInventoryErrorResponse<T>(
  res: Response,
): Promise<InventoryServiceResult<T>> {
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
        'Dữ liệu tồn kho không hợp lệ hoặc thiếu mã bảo mật CSRF.',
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
      message: 'Bạn không có quyền thực hiện thao tác quản lý kho này.',
    }
  }

  if (res.status === 404) {
    return {
      ok: false,
      status: 404,
      code: 'not_found',
      message: serverMessage || 'Không tìm thấy dữ liệu tồn kho cho cuốn sách yêu cầu.',
    }
  }

  if (res.status === 409) {
    return {
      ok: false,
      status: 409,
      code: 'inventory_conflict',
      message:
        serverMessage ||
        'Dữ liệu tồn kho vừa được cập nhật bởi phiên làm việc khác. Vui lòng tải lại.',
    }
  }

  return {
    ok: false,
    status: res.status,
    code: 'server_error',
    message: serverMessage || `Lỗi máy chủ (${res.status}). Vui lòng thử lại sau.`,
  }
}

async function sendInventoryGetRequest<T>(
  url: string,
  networkErrorMessage: string,
): Promise<InventoryServiceResult<T>> {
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

    return await handleInventoryErrorResponse<T>(res)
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

async function sendInventoryMutatingRequest<T>(
  url: string,
  method: 'POST' | 'PATCH',
  body: unknown,
): Promise<InventoryServiceResult<T>> {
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

    return await handleInventoryErrorResponse<T>(res)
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

// ─── Inventory Endpoints ──────────────────────────────────────────────────────

export async function getInventoryList(
  params?: InventoryQueryParams,
): Promise<InventoryServiceResult<PagedResult<InventoryItem>>> {
  const query = new URLSearchParams()

  if (params?.search?.trim()) query.set('search', params.search.trim())
  if (params?.categoryId !== undefined) query.set('categoryId', String(params.categoryId))
  if (params?.stockStatus && params.stockStatus !== 'all') {
    query.set('stockStatus', params.stockStatus)
  }
  if (params?.page !== undefined) query.set('page', String(params.page))
  if (params?.pageSize !== undefined) query.set('pageSize', String(params.pageSize))

  const qs = query.toString()
  return sendInventoryGetRequest<PagedResult<InventoryItem>>(
    `${API_BASE_URL}/api/admin/inventory${qs ? `?${qs}` : ''}`,
    'Không thể kết nối đến máy chủ để tải danh sách tồn kho.',
  )
}

export async function getInventoryLogs(
  bookId: number,
  page = 1,
  pageSize = 20,
): Promise<InventoryServiceResult<PagedResult<InventoryLog>>> {
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  })
  return sendInventoryGetRequest<PagedResult<InventoryLog>>(
    `${API_BASE_URL}/api/admin/inventory/${bookId}/logs?${query.toString()}`,
    'Không thể kết nối đến máy chủ để tải lịch sử biến động kho.',
  )
}

export async function importInventory(
  bookId: number,
  payload: ImportInventoryPayload,
): Promise<InventoryServiceResult<InventoryItem>> {
  return sendInventoryMutatingRequest<InventoryItem>(
    `${API_BASE_URL}/api/admin/inventory/${bookId}/import`,
    'POST',
    payload,
  )
}

export async function adjustInventory(
  bookId: number,
  payload: AdjustInventoryPayload,
): Promise<InventoryServiceResult<InventoryItem>> {
  return sendInventoryMutatingRequest<InventoryItem>(
    `${API_BASE_URL}/api/admin/inventory/${bookId}/adjust`,
    'POST',
    payload,
  )
}

export async function updateLowStockThreshold(
  bookId: number,
  payload: UpdateLowStockThresholdPayload,
): Promise<InventoryServiceResult<InventoryItem>> {
  return sendInventoryMutatingRequest<InventoryItem>(
    `${API_BASE_URL}/api/admin/inventory/${bookId}/threshold`,
    'PATCH',
    payload,
  )
}
