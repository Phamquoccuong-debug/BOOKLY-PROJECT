import { API_BASE_URL } from '../config/api'
import { fetchCsrfToken } from './authService'

export async function storefrontRequest<T>(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (method !== 'GET') {
    const csrf = await fetchCsrfToken()
    if (!csrf)
      throw new Error('Không thể xác minh yêu cầu. Vui lòng đăng nhập lại.')
    headers[csrf.headerName || 'X-CSRF-TOKEN'] = csrf.csrfToken
    headers['Content-Type'] = 'application/json'
  }
  const response = await fetch(API_BASE_URL + '/api/' + path, {
    method,
    headers,
    credentials: 'include',
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => null)
    const errors =
      error?.errors && typeof error.errors === 'object'
        ? Object.values(error.errors).flat().join('; ')
        : ''
    throw new Error(
      error?.message || errors || 'Yêu cầu thất bại (' + response.status + ')',
    )
  }
  return response.status === 204 ? (undefined as T) : response.json()
}
