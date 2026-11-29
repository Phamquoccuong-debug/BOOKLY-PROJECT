// ─── User Roles ───────────────────────────────────────────────────────────────
// Role assignment and authorization is enforced by the backend.
// Frontend uses these types for display / UI branching only.

export type UserRole = 'customer' | 'admin'

// ─── Authenticated User ───────────────────────────────────────────────────────
// Shape returned by the ASP.NET Core API after a successful login.
// Not yet implemented – reserved for future backend integration.

export interface AuthUser {
  id: string
  fullName: string
  email: string
  role: UserRole
}

// ─── Login Payload ────────────────────────────────────────────────────────────

export interface LoginPayload {
  email: string
  password: string
}

// ─── Register Payload ─────────────────────────────────────────────────────────
// The role field is intentionally absent; the backend assigns 'customer'
// to every self-registered account. Users cannot self-assign 'admin'.

export interface RegisterPayload {
  fullName: string
  email: string
  password: string
}

// ─── Auth Service Response ────────────────────────────────────────────────────

export type AuthServiceStatus =
  | 'not_connected' // API not wired yet – current state
  | 'success'
  | 'invalid_credentials'
  | 'email_taken'
  | 'server_error'

export interface AuthResult {
  status: AuthServiceStatus
  message: string
  user?: AuthUser
}

