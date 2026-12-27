import { createContext } from 'react'

export type FavoritesContextValue = {
  ids: number[]
  loading: boolean
  pending: number[]
  error: string
  toggle: (id: number) => Promise<void>
}

export const FavoritesContext = createContext<FavoritesContextValue | null>(null)
