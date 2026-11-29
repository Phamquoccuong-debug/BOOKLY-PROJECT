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
  LoginResponseData,
  CurrentUser,
  GetCurrentUserResult,
  LogoutResult,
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

// ─── Current User ─────────────────────────────────────────────────────────────

/**
 * Retrieves the current authenticated user's profile from GET /api/auth/me
 * using the HttpOnly 'BOOKLY.Auth' cookie.
 * No CSRF token is required as this is a read-only GET request.
 */
export async function getCurrentUser(): Promise<GetCurrentUserResult> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
    })

    if (res.status === 200) {
      const user = (await res.json()) as CurrentUser
      return {
        status: 'success',
        user,
      }
    }

    if (res.status === 401) {
      return {
        status: 'unauthenticated',
        message: 'Chưa đăng nhập hoặc phiên đăng nhập đã hết hạn. • Unauthenticated or session expired.',
      }
    }

    const errorJson = await res.json().catch(() => null)
    return {
      status: 'error',
      message:
        errorJson?.message ||
        `Lỗi máy chủ (${res.status}). Vui lòng thử lại sau. • Server error (${res.status}).`,
    }
  } catch (error) {
    console.error('Failed to get current user:', error)
    return {
      status: 'error',
      message:
        'Không thể kết nối đến máy chủ backend (http://localhost:5000). • Unable to connect to backend server.',
    }
  }
}

// ─── Login ────────────────────────────────────────────────────────────────────

export async function login(payload: LoginPayload): Promise<AuthResult> {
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

    // 2. Send login request with CSRF token header and credentials: 'include'
    const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        [headerName]: csrfData.csrfToken,
      },
      body: JSON.stringify({
        email: payload.email,
        password: payload.password,
        rememberMe: payload.rememberMe ?? false,
      }),
    })

    // 3. Handle responses
    if (res.status === 200) {
      const data = (await res.json()) as LoginResponseData
      return {
        status: 'success',
        message: data.message || 'Đăng nhập thành công! • Logged in successfully.',
        data,
      }
    }

    if (res.status === 401) {
      const errorJson = await res.json().catch(() => null)
      return {
        status: 'invalid_credentials',
        message:
          errorJson?.message ||
          'Email hoặc mật khẩu không chính xác. • Invalid email or password.',
      }
    }

    if (res.status === 423) {
      const errorJson = await res.json().catch(() => null)
      return {
        status: 'account_locked',
        message:
          errorJson?.message ||
          'Tài khoản tạm thời bị khóa do đăng nhập sai nhiều lần. Vui lòng thử lại sau 15 phút. • Account temporarily locked due to multiple failed login attempts. Please try again in 15 minutes.',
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
          'Dữ liệu đăng nhập không hợp lệ hoặc mã bảo mật đã hết hạn. • Invalid login data or expired security token.',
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
    console.error('Login network error:', error)
    return {
      status: 'server_error',
      message:
        'Không thể kết nối đến máy chủ backend (http://localhost:5000). Vui lòng đảm bảo backend đang hoạt động. • Unable to connect to backend server. Please verify backend is running.',
    }
  }
}

// ─── Logout ───────────────────────────────────────────────────────────────────

/**
 * Signs out the currently authenticated user by sending POST /api/auth/logout.
 * Requires a valid CSRF token in the 'X-CSRF-TOKEN' header along with the
 * HttpOnly 'BOOKLY.Antiforgery' and 'BOOKLY.Auth' cookies.
 * The backend clears the 'BOOKLY.Auth' cookie upon success.
 */
export async function logout(): Promise<LogoutResult> {
  try {
    // 1. Fetch CSRF token for the authenticated session
    const csrfData = await fetchCsrfToken()
    if (!csrfData || !csrfData.csrfToken) {
      return {
        status: 'server_error',
        message:
          'Không thể thiết lập kết nối an toàn với máy chủ (lỗi CSRF). Vui lòng thử lại sau. • Unable to establish secure connection (CSRF error).',
      }
    }

    const headerName = csrfData.headerName || 'X-CSRF-TOKEN'

    // 2. Call POST /api/auth/logout
    const res = await fetch(`${API_BASE_URL}/api/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        [headerName]: csrfData.csrfToken,
      },
    })

    if (res.status === 200) {
      const data = await res.json().catch(() => null)
      return {
        status: 'success',
        message: data?.message || 'Đăng xuất thành công. • Logged out successfully.',
      }
    }

    if (res.status === 401) {
      return {
        status: 'unauthenticated',
        message: 'Phiên đăng nhập đã hết hạn hoặc không tồn tại. • Session expired or not found.',
      }
    }

    if (res.status === 400) {
      return {
        status: 'invalid_csrf',
        message: 'Mã bảo mật CSRF không hợp lệ hoặc đã hết hạn. • Invalid or expired CSRF token.',
      }
    }

    const errorJson = await res.json().catch(() => null)
    return {
      status: 'server_error',
      message:
        errorJson?.message ||
        `Lỗi máy chủ khi đăng xuất (${res.status}). Vui lòng thử lại sau. • Server error (${res.status}).`,
    }
  } catch (error) {
    console.error('Logout network error:', error)
    return {
      status: 'server_error',
      message:
        'Không thể kết nối đến máy chủ backend (http://localhost:5000). Vui lòng kiểm tra kết nối mạng. • Unable to connect to backend server.',
    }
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
