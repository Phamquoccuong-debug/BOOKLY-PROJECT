import { useState, useEffect, useCallback, useRef, type ReactNode } from 'react'
import { getCurrentUser, logout as authServiceLogout } from '../services/authService'
import { AuthContext, type AuthStatus } from './authTypes'
import type { CurrentUser } from '../types/auth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')

  const isLoggingOutRef = useRef(false)
  const requestIdRef = useRef(0)

  const refreshUser = useCallback(async (): Promise<CurrentUser | null> => {
    const currentReqId = ++requestIdRef.current
    try {
      const res = await getCurrentUser()
      if (currentReqId !== requestIdRef.current) return null

      if (res.status === 'success' && res.user) {
        setUser(res.user)
        setStatus('authenticated')
        return res.user
      }

      if (res.status === 'unauthenticated') {
        setUser(null)
        setStatus('unauthenticated')
        return null
      }

      // Network error or server error (500, etc.)
      setUser(null)
      setStatus('error')
      return null
    } catch {
      if (currentReqId === requestIdRef.current) {
        setUser(null)
        setStatus('error')
      }
      return null
    }
  }, [])

  const logout = useCallback(async (): Promise<{ success: boolean; message: string }> => {
    if (isLoggingOutRef.current) {
      return {
        success: false,
        message: 'Đang xử lý đăng xuất, vui lòng đợi... • Logout in progress, please wait.',
      }
    }

    isLoggingOutRef.current = true
    const currentReqId = ++requestIdRef.current

    try {
      const res = await authServiceLogout()

      // If another auth request superseded this one, do not overwrite
      if (currentReqId !== requestIdRef.current) {
        return {
          success: false,
          message: 'Yêu cầu đăng xuất bị gián đoạn. • Logout request superseded.',
        }
      }

      if (res.status === 'success') {
        setUser(null)
        setStatus('unauthenticated')
        return { success: true, message: res.message }
      }

      if (res.status === 'unauthenticated') {
        // Backend indicated session was already invalid; verify via /me to synchronize real state
        const meRes = await getCurrentUser()
        if (meRes.status === 'unauthenticated') {
          setUser(null)
          setStatus('unauthenticated')
          return {
            success: true,
            message: 'Phiên làm việc đã hết hạn. Bạn đã ở trạng thái khách.',
          }
        }
      }

      // If failed (500, network error, invalid CSRF, etc.): do NOT clear authenticated state
      return { success: false, message: res.message }
    } catch {
      return {
        success: false,
        message: 'Không thể hoàn tất đăng xuất do lỗi kết nối. Vui lòng thử lại.',
      }
    } finally {
      isLoggingOutRef.current = false
    }
  }, [])

  useEffect(() => {
    let isMounted = true

    const initAuth = async () => {
      const currentReqId = ++requestIdRef.current
      const res = await getCurrentUser()
      if (!isMounted || currentReqId !== requestIdRef.current) return

      if (res.status === 'success' && res.user) {
        setUser(res.user)
        setStatus('authenticated')
      } else if (res.status === 'unauthenticated') {
        setUser(null)
        setStatus('unauthenticated')
      } else {
        setUser(null)
        setStatus('error')
      }
    }

    initAuth()

    return () => {
      isMounted = false
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, status, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
