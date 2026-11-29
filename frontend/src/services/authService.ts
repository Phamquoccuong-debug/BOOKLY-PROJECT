/**
 * authService.ts
 *
 * Authentication service for BOOKLY with ASP.NET Core Web API.
 * Uses HttpOnly cookie authentication and Anti-forgery (CSRF) token validation.
 *
 * NOTE: Credentials and tokens are NEVER stored in localStorage or sessionStorage.
 */

import { API_BASE_URL } from '../config/api'
import type {
  LoginPayload,
  RegisterPayload,
  AuthResult,
  CsrfTokenResponse,
  RegisterResponseData,
} from '../types/auth'

/**
 * Retrieves the CSRF request token from the backend while the browser
 * automatically receives and stores the HttpOnly 'BOOKLY.Antiforgery' cookie.
 */
export async function fetchCsrfToken(): Promise<CsrfTokenResponse | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/auth/csrf-token`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
    })

    if (!res.ok) {
      console.error(`CSRF endpoint responded with status: ${res.status}`)
      return null
    }

    const data = (await res.json()) as CsrfTokenResponse
    return data
  } catch (error) {
    console.error('Network error while requesting CSRF token:', error)
    return null
  }
}

// ─── Login (Reserved for future step) ─────────────────────────────────────────

export async function login(_payload: LoginPayload): Promise<AuthResult> {
  return {
    status: 'not_connected',
    message:
      'Chức năng đăng nhập đang được hoàn thiện ở bước tiếp theo. • Login functionality will be implemented in the next step.',
  }
}

// ─── Register ─────────────────────────────────────────────────────────────────

export async function register(payload: RegisterPayload): Promise<AuthResult> {
  try {
    // 1. Fetch CSRF token and set HttpOnly antiforgery cookie
    const csrfData = await fetchCsrfToken()
    if (!csrfData || !csrfData.csrfToken) {
      return {
        status: 'server_error',
        message:
          'Không thể thiết lập kết nối an toàn với máy chủ (lỗi CSRF). Vui lòng thử lại sau. • Unable to establish secure connection with server (CSRF error). Please try again.',
      }
    }

    const headerName = csrfData.headerName || 'X-CSRF-TOKEN'

    // 2. Send registration request with CSRF token header and credentials: 'include'
    const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        [headerName]: csrfData.csrfToken,
      },
      body: JSON.stringify({
        fullName: payload.fullName,
        email: payload.email,
        password: payload.password,
        confirmPassword: payload.confirmPassword,
      }),
    })

    // 3. Handle responses
    if (res.status === 201) {
      const data = (await res.json()) as RegisterResponseData
      return {
        status: 'success',
        message: data.message || 'Đăng ký tài khoản thành công! • Account registered successfully.',
        data,
      }
    }

    if (res.status === 409) {
      const errorJson = await res.json().catch(() => null)
      return {
        status: 'email_taken',
        message:
          errorJson?.message ||
          'Email này đã được sử dụng. Vui lòng đăng nhập hoặc chọn email khác. • This email is already registered.',
      }
    }

    if (res.status === 400) {
      const errorJson = await res.json().catch(() => null)
      const errorList: string[] = []

      if (errorJson?.errors) {
        if (Array.isArray(errorJson.errors)) {
          errorList.push(...errorJson.errors)
        } else if (typeof errorJson.errors === 'object') {
          for (const key of Object.keys(errorJson.errors)) {
            const msgs = errorJson.errors[key]
            if (Array.isArray(msgs)) {
              errorList.push(...msgs)
            } else if (typeof msgs === 'string') {
              errorList.push(msgs)
            }
          }
        }
      }

      return {
        status: 'validation_error',
        message:
          errorJson?.message ||
          'Dữ liệu đăng ký không hợp lệ. Vui lòng kiểm tra lại. • Invalid registration data.',
        errors: errorList.length > 0 ? errorList : undefined,
      }
    }

    // Server or unhandled errors (500, etc.)
    const errorJson = await res.json().catch(() => null)
    return {
      status: 'server_error',
      message:
        errorJson?.message ||
        `Đã xảy ra lỗi máy chủ (${res.status}). Vui lòng thử lại sau. • Server error occurred (${res.status}).`,
    }
  } catch (error) {
    console.error('Registration network error:', error)
    return {
      status: 'server_error',
      message:
        'Không thể kết nối đến máy chủ backend (http://localhost:5000). Vui lòng đảm bảo backend đang hoạt động. • Unable to connect to backend server. Please verify backend is running.',
    }
  }
}
