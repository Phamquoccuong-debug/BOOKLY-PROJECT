/**
 * authService.ts
 *
 * Authentication service interface for BOOKLY.
 *
 * CURRENT STATE: Not connected to a backend.
 * All calls return { status: 'not_connected' } as an honest placeholder.
 *
 * INTEGRATION POINT:
 * When the ASP.NET Core API is ready, replace the bodies of `login` and
 * `register` with real `fetch`/`axios` calls to:
 *   POST /api/auth/login
 *   POST /api/auth/register
 *
 * DO NOT:
 *   - Store passwords in localStorage
 *   - Create fake authentication tokens
 *   - Set a client-controlled isAdmin flag
 *   - Simulate a successful login
 */

import type { LoginPayload, RegisterPayload, AuthResult } from '../types/auth'

// ─── API base URL ─────────────────────────────────────────────────────────────
// Will be sourced from an environment variable once the backend is live.
// const API_BASE = import.meta.env.VITE_API_URL ?? ''

// ─── Login ────────────────────────────────────────────────────────────────────

export async function login(_payload: LoginPayload): Promise<AuthResult> {
  // TODO: replace with real API call when ASP.NET Core backend is available.
  // Example:
  //   const res = await fetch(`${API_BASE}/api/auth/login`, {
  //     method: 'POST',
  //     headers: { 'Content-Type': 'application/json' },
  //     body: JSON.stringify(_payload),
  //   })
  //   if (!res.ok) {
  //     const err = await res.json()
  //     return { status: 'invalid_credentials', message: err.message }
  //   }
  //   const data = await res.json()
  //   return { status: 'success', user: data.user }

  return {
    status: 'not_connected',
    message:
      'Dịch vụ xác thực chưa được kết nối. Vui lòng thử lại sau khi backend được triển khai. • Authentication service is not connected yet. Please try again once the backend is deployed.',
  }
}

// ─── Register ─────────────────────────────────────────────────────────────────

export async function register(_payload: RegisterPayload): Promise<AuthResult> {
  // TODO: replace with real API call when ASP.NET Core backend is available.
  // Example:
  //   const res = await fetch(`${API_BASE}/api/auth/register`, {
  //     method: 'POST',
  //     headers: { 'Content-Type': 'application/json' },
  //     body: JSON.stringify(_payload),
  //   })
  //   if (!res.ok) {
  //     const err = await res.json()
  //     return { status: 'email_taken', message: err.message }
  //   }
  //   return { status: 'success', message: 'Account created.' }

  return {
    status: 'not_connected',
    message:
      'Dịch vụ xác thực chưa được kết nối. Vui lòng thử lại sau khi backend được triển khai. • Authentication service is not connected yet. Please try again once the backend is deployed.',
  }
}

