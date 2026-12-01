/**
 * cartService.ts
 *
 * API client for BOOKLY Customer Shopping Cart endpoints (/api/cart*).
 * Uses HttpOnly Cookie authentication (credentials: 'include') and CSRF protection
 * via X-CSRF-TOKEN for state-changing requests (POST, PUT, DELETE).
 */

import { API_BASE_URL } from '../config/api'
import { fetchCsrfToken } from './authService'
import type {
  AddCartItemPayload,
  Cart,
  CartServiceResult,
  UpdateCartItemPayload,
} from '../types/cart'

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

async function handleCartErrorResponse<T>(res: Response): Promise<CartServiceResult<T>> {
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
        'Dữ liệu giỏ hàng không hợp lệ hoặc thiếu mã bảo mật CSRF.',
      errors: errors.length > 0 ? errors : undefined,
    }
  }

  if (res.status === 401) {
    return {
      ok: false,
      status: 401,
      code: 'unauthorized',
      message: 'Vui lòng đăng nhập để sử dụng giỏ hàng.',
    }
  }

  if (res.status === 403) {
    return {
      ok: false,
      status: 403,
      code: 'forbidden',
      message: 'Chỉ tài khoản khách hàng (Customer) mới được sử dụng giỏ hàng.',
    }
  }

  if (res.status === 404) {
    return {
      ok: false,
      status: 404,
      code: 'not_found',
      message: serverMessage || 'Không tìm thấy sách hoặc sản phẩm trong giỏ hàng.',
    }
  }

  if (res.status === 409) {
    return {
      ok: false,
      status: 409,
      code: 'cart_conflict',
      message:
        serverMessage ||
        'Số lượng yêu cầu vượt quá tồn kho khả dụng hiện tại. Giỏ hàng đã được làm mới.',
    }
  }

  return {
    ok: false,
    status: res.status,
    code: 'server_error',
    message: serverMessage || `Lỗi máy chủ (${res.status}). Vui lòng thử lại sau.`,
  }
}

async function sendCartMutatingRequest(
  url: string,
  method: 'POST' | 'PUT' | 'DELETE',
  body?: unknown,
): Promise<CartServiceResult<Cart>> {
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
    const headers: Record<string, string> = {
      Accept: 'application/json',
      [headerName]: csrfData.csrfToken,
    }
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json'
    }

    const res = await fetch(url, {
      method,
      credentials: 'include',
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })

    if (res.ok) {
      const data = (await res.json()) as Cart
      return { ok: true, data }
    }

    return await handleCartErrorResponse<Cart>(res)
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

// ─── Cart Endpoints ───────────────────────────────────────────────────────────

export async function getCart(): Promise<CartServiceResult<Cart>> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/cart`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
    })

    if (res.ok) {
      const data = (await res.json()) as Cart
      return { ok: true, data }
    }

    return await handleCartErrorResponse<Cart>(res)
  } catch (error) {
    console.error('Network error during GET /api/cart:', error)
    return {
      ok: false,
      status: 0,
      code: 'network_error',
      message: 'Không thể kết nối đến máy chủ để tải giỏ hàng.',
    }
  }
}

export async function addCartItem(
  payload: AddCartItemPayload,
): Promise<CartServiceResult<Cart>> {
  return sendCartMutatingRequest(`${API_BASE_URL}/api/cart/items`, 'POST', payload)
}

export async function updateCartItem(
  bookId: number,
  payload: UpdateCartItemPayload,
): Promise<CartServiceResult<Cart>> {
  return sendCartMutatingRequest(`${API_BASE_URL}/api/cart/items/${bookId}`, 'PUT', payload)
}

export async function removeCartItem(bookId: number): Promise<CartServiceResult<Cart>> {
  return sendCartMutatingRequest(`${API_BASE_URL}/api/cart/items/${bookId}`, 'DELETE')
}

export async function clearCart(): Promise<CartServiceResult<Cart>> {
  return sendCartMutatingRequest(`${API_BASE_URL}/api/cart`, 'DELETE')
}
