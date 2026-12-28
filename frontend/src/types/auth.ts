// ─── User Roles ───────────────────────────────────────────────────────────────
// Role assignment and authorization is enforced by the backend.
// Frontend uses these types for display / UI branching only.

export type UserRole = 'Customer' | 'Staff' | 'Admin' | 'customer' | 'admin'

// ─── Authenticated User ───────────────────────────────────────────────────────
// Shape returned by the ASP.NET Core API after a successful login.
// Reserved for future login backend integration.

export interface AuthUser {
  id: string | number
  fullName: string
  email: string
  role: UserRole
}

// ─── Login Payload ────────────────────────────────────────────────────────────

export interface LoginPayload {
  email: string
  password: string
  rememberMe?: boolean
}

// ─── Register Payload ─────────────────────────────────────────────────────────
// Matches backend RegisterDto. Role is intentionally absent;
// the backend hardcodes 'Customer' role in an atomic transaction.

export interface RegisterPayload {
  fullName: string
  email: string
  password: string
  confirmPassword: string
  otpCode: string
}

export interface ResetPasswordPayload {
  email: string
  otpCode: string
  newPassword: string
  confirmPassword: string
}

export type OtpActionStatus =
  | 'success'
  | 'email_taken'
  | 'cooldown'
  | 'validation_error'
  | 'invalid_otp'
  | 'email_delivery_failed'
  | 'server_error'

export interface OtpActionResult {
  status: OtpActionStatus
  message: string
  retryAfterSeconds?: number
  cooldownSeconds?: number
  errors?: string[]
}

// ─── Backend Response Contracts ───────────────────────────────────────────────

export interface RegisterResponseData {
  userId: number
  fullName: string
  email: string
  role: string
  message: string
}

export interface LoginResponseData {
  userId: number
  fullName: string
  email: string
  role: string
  message: string
}

export interface CsrfTokenResponse {
  csrfToken: string
  headerName: string
}

// ─── Current User (matches Backend CurrentUserResponseDto) ─────────────────────

export interface CurrentUser {
  userId: number
  fullName: string
  email: string
  role: string
  status: string
}

export type GetCurrentUserStatus = 'success' | 'unauthenticated' | 'error'

export interface GetCurrentUserResult {
  status: GetCurrentUserStatus
  user?: CurrentUser
  message?: string
}

// ─── Logout Response Contract ─────────────────────────────────────────────────

export type LogoutStatus = 'success' | 'unauthenticated' | 'invalid_csrf' | 'server_error'

export interface LogoutResult {
  status: LogoutStatus
  message: string
}

// ─── Auth Service Response ────────────────────────────────────────────────────

export type AuthServiceStatus =
  | 'not_connected'
  | 'success'
  | 'invalid_credentials'
  | 'account_locked'
  | 'email_taken'
  | 'invalid_otp'
  | 'validation_error'
  | 'invalid_csrf_token'
  | 'server_error'

export interface AuthResult {
  status: AuthServiceStatus
  message: string
  user?: AuthUser
  data?: RegisterResponseData | LoginResponseData
  errors?: string[]
}
