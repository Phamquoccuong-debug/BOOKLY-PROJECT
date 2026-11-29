import { createContext } from 'react'
import type { CurrentUser } from '../types/auth'

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error'

export interface AuthContextValue {
  user: CurrentUser | null
  status: AuthStatus
  refreshUser: () => Promise<CurrentUser | null>
  logout: () => Promise<{ success: boolean; message: string }>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
