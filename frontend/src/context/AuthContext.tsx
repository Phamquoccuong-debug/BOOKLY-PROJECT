import { useState, useEffect, useCallback, type ReactNode } from 'react'
import { getCurrentUser } from '../services/authService'
import { AuthContext, type AuthStatus } from './authTypes'
import type { CurrentUser } from '../types/auth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')

  const refreshUser = useCallback(async (): Promise<CurrentUser | null> => {
    try {
      const res = await getCurrentUser()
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
      setUser(null)
      setStatus('error')
      return null
    }
  }, [])

  useEffect(() => {
    let isMounted = true

    const initAuth = async () => {
      const res = await getCurrentUser()
      if (!isMounted) return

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
    <AuthContext.Provider value={{ user, status, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}
