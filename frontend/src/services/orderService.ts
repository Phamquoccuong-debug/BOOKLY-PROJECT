import { API_BASE_URL } from '../config/api'
import { fetchCsrfToken } from './authService'
import type {
  AdminOrderQueryParams,
  AdminTargetOrderStatus,
  CheckoutRequestPayload,
  MockVnpayOutcome,
  OrderDetailDto,
  OrderQueryParams,
  OrderServiceResult,
  OrderStatus,
  PagedOrdersResult,
  PaymentMethod,
  PaymentStatus,
} from '../types/order'

function extractErrors(errorJson: Record<string, unknown> | null): string[] {
  const result: string[] = []
  const raw = errorJson?.errors
  if (!raw) return result

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string') result.push(item)
    }
  } else if (typeof raw === 'object') {
    for (const key of Object.keys(raw as Record<string, unknown>)) {
      const msgs = (raw as Record<string, unknown>)[key]
      if (Array.isArray(msgs)) {
        for (const msg of msgs) {
          if (typeof msg === 'string') result.push(msg)
        }
      } else if (typeof msgs === 'string') {
        result.push(msgs)
      }
    }
  }

  return result
}

async function handleOrderError<T>(res: Response): Promise<OrderServiceResult<T>> {
  const errorJson = (await res.json().catch(() => null)) as Record<string, unknown> | null
  const serverMessage = typeof errorJson?.message === 'string' ? errorJson.message : undefined
  const errors = extractErrors(errorJson)

  if (res.status === 400) {
    return {
      ok: false,
      status: 400,
      code: 'validation_error',
      message: serverMessage || errors[0] || 'Dữ liệu đơn hàng không hợp lệ.',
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
      message: serverMessage || 'Bạn không có quyền thực hiện thao tác này.',
    }
  }

  if (res.status === 404) {
    return {
      ok: false,
      status: 404,
      code: 'not_found',
      message: serverMessage || 'Không tìm thấy đơn hàng yêu cầu.',
    }
  }

  if (res.status === 409) {
    return {
      ok: false,
      status: 409,
      code: 'order_conflict',
      message: serverMessage || 'Trạng thái đơn hàng hoặc tồn kho vừa thay đổi. Vui lòng thử lại.',
    }
  }

  const isConfigError = errorJson?.status === 'configuration_error'
  return {
    ok: false,
    status: res.status,
    code: isConfigError ? 'configuration_error' : 'server_error',
    message: serverMessage || `Lỗi máy chủ (${res.status}). Vui lòng thử lại sau.`,
  }
}

async function sendGet<T>(url: string, networkMessage: string): Promise<OrderServiceResult<T>> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })

    if (res.ok) {
      const data = (await res.json()) as T
      return { ok: true, data }
    }

    return await handleOrderError<T>(res)
  } catch (error) {
    console.error(`Network error during GET ${url}:`, error)
    return {
      ok: false,
      status: 0,
      code: 'network_error',
      message: networkMessage,
    }
  }
}

async function sendMutating<T>(
  url: string,
  method: 'POST' | 'PATCH',
  body?: unknown,
): Promise<OrderServiceResult<T>> {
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
      const data = (await res.json()) as T
      return { ok: true, data }
    }

    return await handleOrderError<T>(res)
  } catch (error) {
    console.error(`Network error during ${method} ${url}:`, error)
    return {
      ok: false,
      status: 0,
      code: 'network_error',
      message: 'Không thể kết nối đến máy chủ backend. Vui lòng thử lại.',
    }
  }
}

// ─── Customer Order Endpoints ─────────────────────────────────────────────────

export async function checkoutOrder(
  payload: CheckoutRequestPayload,
): Promise<OrderServiceResult<OrderDetailDto>> {
  return sendMutating<OrderDetailDto>(`${API_BASE_URL}/api/orders/checkout`, 'POST', payload)
}

export async function getMyOrders(
  params?: OrderQueryParams,
): Promise<OrderServiceResult<PagedOrdersResult>> {
  const query = new URLSearchParams()
  if (params?.orderStatus) query.set('orderStatus', params.orderStatus)
  if (params?.page !== undefined) query.set('page', String(params.page))
  if (params?.pageSize !== undefined) query.set('pageSize', String(params.pageSize))

  const qs = query.toString()
  return sendGet<PagedOrdersResult>(
    `${API_BASE_URL}/api/orders/my${qs ? `?${qs}` : ''}`,
    'Không thể tải lịch sử đơn hàng của bạn.',
  )
}

export async function getMyOrderDetail(
  orderId: number,
): Promise<OrderServiceResult<OrderDetailDto>> {
  return sendGet<OrderDetailDto>(
    `${API_BASE_URL}/api/orders/${orderId}`,
    'Không thể tải chi tiết đơn hàng.',
  )
}

export async function cancelMyOrder(
  orderId: number,
): Promise<OrderServiceResult<OrderDetailDto>> {
  return sendMutating<OrderDetailDto>(`${API_BASE_URL}/api/orders/${orderId}/cancel`, 'POST')
}

export async function submitMockVnpayCallback(
  orderId: number,
  txnRef: string,
  outcome: MockVnpayOutcome,
): Promise<OrderServiceResult<OrderDetailDto>> {
  return sendMutating<OrderDetailDto>(
    `${API_BASE_URL}/api/orders/${orderId}/mock-vnpay-callback`,
    'POST',
    { txnRef, outcome },
  )
}

// ─── Staff / Admin Order Endpoints ────────────────────────────────────────────

export async function getAdminOrders(
  params?: AdminOrderQueryParams,
): Promise<OrderServiceResult<PagedOrdersResult>> {
  const query = new URLSearchParams()
  if (params?.search?.trim()) query.set('search', params.search.trim())
  if (params?.orderStatus) query.set('orderStatus', params.orderStatus)
  if (params?.paymentStatus) query.set('paymentStatus', params.paymentStatus)
  if (params?.paymentMethod) query.set('paymentMethod', params.paymentMethod)
  if (params?.requiresReview !== undefined) {
    query.set('requiresReview', String(params.requiresReview))
  }
  if (params?.page !== undefined) query.set('page', String(params.page))
  if (params?.pageSize !== undefined) query.set('pageSize', String(params.pageSize))

  const qs = query.toString()
  return sendGet<PagedOrdersResult>(
    `${API_BASE_URL}/api/admin/orders${qs ? `?${qs}` : ''}`,
    'Không thể tải danh sách quản lý đơn hàng.',
  )
}

export async function getAdminOrderDetail(
  orderId: number,
): Promise<OrderServiceResult<OrderDetailDto>> {
  return sendGet<OrderDetailDto>(
    `${API_BASE_URL}/api/admin/orders/${orderId}`,
    'Không thể tải chi tiết đơn hàng quản trị.',
  )
}

export async function updateAdminOrderStatus(
  orderId: number,
  targetStatus: AdminTargetOrderStatus,
): Promise<OrderServiceResult<OrderDetailDto>> {
  return sendMutating<OrderDetailDto>(
    `${API_BASE_URL}/api/admin/orders/${orderId}/status`,
    'PATCH',
    { targetStatus },
  )
}

// ─── Formatting & Status Helpers ──────────────────────────────────────────────

export function getOrderStatusLabel(status: OrderStatus): string {
  switch (status) {
    case 'PENDING_PAYMENT':
      return 'Chờ thanh toán'
    case 'CONFIRMED':
      return 'Đã xác nhận'
    case 'PROCESSING':
      return 'Đang xử lý'
    case 'SHIPPING':
      return 'Đang giao hàng'
    case 'COMPLETED':
      return 'Hoàn tất'
    case 'CANCELLED':
      return 'Đã hủy'
  }
}

export function getPaymentStatusLabel(status: PaymentStatus): string {
  switch (status) {
    case 'PENDING':
      return 'Chưa thanh toán'
    case 'PAID':
      return 'Đã thanh toán'
    case 'FAILED':
      return 'Thất bại'
    case 'CANCELLED':
      return 'Đã hủy'
    case 'EXPIRED':
      return 'Hết hạn'
  }
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  return method === 'VNPAY' ? 'Thanh toán qua VNPAY' : 'Thanh toán khi nhận hàng (COD)'
}

export function parseUtcIsoDate(isoString: string | null | undefined): Date | null {
  if (!isoString) return null
  const trimmed = isoString.trim()
  if (!trimmed) return null
  const hasTimeZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)
  const normalized = hasTimeZone ? trimmed : `${trimmed}Z`
  const date = new Date(normalized)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDateTimeVi(isoString: string | null | undefined): string {
  const date = parseUtcIsoDate(isoString)
  if (!date) return '—'
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
