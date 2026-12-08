import { API_BASE_URL } from '../config/api'
import { fetchCsrfToken } from './authService'
import type { OrderServiceResult, ShippingFeeDto } from '../types/order'

async function parseSettingsError<T>(res: Response): Promise<OrderServiceResult<T>> {
  const errorJson = (await res.json().catch(() => null)) as Record<string, unknown> | null
  const serverMessage = typeof errorJson?.message === 'string' ? errorJson.message : undefined

  if (res.status === 400) {
    return {
      ok: false,
      status: 400,
      code: 'validation_error',
      message: serverMessage || 'Giá trị phí vận chuyển không hợp lệ.',
    }
  }

  if (res.status === 401) {
    return {
      ok: false,
      status: 401,
      code: 'unauthorized',
      message: 'Vui lòng đăng nhập để tiếp tục.',
    }
  }

  if (res.status === 403) {
    return {
      ok: false,
      status: 403,
      code: 'forbidden',
      message: 'Bạn không có quyền truy cập cấu hình phí vận chuyển.',
    }
  }

  if (res.status === 404) {
    return {
      ok: false,
      status: 404,
      code: 'not_found',
      message: serverMessage || 'Không tìm thấy cấu hình phí vận chuyển trong hệ thống.',
    }
  }

  return {
    ok: false,
    status: res.status,
    code: 'configuration_error',
    message: serverMessage || `Lỗi cấu hình hệ thống (${res.status}).`,
  }
}

export async function getShippingFee(): Promise<OrderServiceResult<ShippingFeeDto>> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/settings/shipping-fee`, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })

    if (res.ok) {
      const data = (await res.json()) as ShippingFeeDto
      return { ok: true, data }
    }

    return await parseSettingsError<ShippingFeeDto>(res)
  } catch (error) {
    console.error('Network error during GET /api/settings/shipping-fee:', error)
    return {
      ok: false,
      status: 0,
      code: 'network_error',
      message: 'Không thể kết nối máy chủ để lấy phí vận chuyển.',
    }
  }
}

export async function getAdminShippingFee(): Promise<OrderServiceResult<ShippingFeeDto>> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/settings/shipping-fee`, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })

    if (res.ok) {
      const data = (await res.json()) as ShippingFeeDto
      return { ok: true, data }
    }

    return await parseSettingsError<ShippingFeeDto>(res)
  } catch (error) {
    console.error('Network error during GET /api/admin/settings/shipping-fee:', error)
    return {
      ok: false,
      status: 0,
      code: 'network_error',
      message: 'Không thể kết nối máy chủ để tải cấu hình phí vận chuyển.',
    }
  }
}

export async function updateShippingFee(
  shippingFee: number,
): Promise<OrderServiceResult<ShippingFeeDto>> {
  try {
    const csrfData = await fetchCsrfToken()
    if (!csrfData || !csrfData.csrfToken) {
      return {
        ok: false,
        status: 0,
        code: 'csrf_error',
        message: 'Không thể lấy mã bảo mật CSRF từ máy chủ.',
      }
    }

    const headerName = csrfData.headerName || 'X-CSRF-TOKEN'
    const res = await fetch(`${API_BASE_URL}/api/admin/settings/shipping-fee`, {
      method: 'PUT',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        [headerName]: csrfData.csrfToken,
      },
      body: JSON.stringify({ shippingFee }),
    })

    if (res.ok) {
      const data = (await res.json()) as ShippingFeeDto
      return { ok: true, data }
    }

    return await parseSettingsError<ShippingFeeDto>(res)
  } catch (error) {
    console.error('Network error during PUT /api/admin/settings/shipping-fee:', error)
    return {
      ok: false,
      status: 0,
      code: 'network_error',
      message: 'Không thể kết nối máy chủ để cập nhật phí vận chuyển.',
    }
  }
}
