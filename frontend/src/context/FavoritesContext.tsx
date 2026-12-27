import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useAuth } from './useAuth'
import { storefrontRequest } from '../services/storefrontService'

type Value = {
  ids: number[]
  loading: boolean
  pending: number[]
  error: string
  toggle: (id: number) => Promise<void>
}
const FavoritesContext = createContext<Value | null>(null)
export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user, status } = useAuth()
  const customer = status === 'authenticated' && user?.role === 'Customer'
  const [ids, setIds] = useState<number[]>([]),
    [loading, setLoading] = useState(false),
    [pending, setPending] = useState<number[]>([]),
    [error, setError] = useState('')
  const epoch = useRef(0),
    pendingRef = useRef(new Set<number>())
  useEffect(() => {
    const generation = ++epoch.current
    setIds([])
    setPending([])
    pendingRef.current.clear()
    setError('')
    if (!customer) {
      setLoading(false)
      return
    }
    setLoading(true)
    void storefrontRequest<number[]>('account/favorites')
      .then((r) => {
        if (generation === epoch.current) setIds(r)
      })
      .catch((e) => {
        if (generation === epoch.current) setError(String(e))
      })
      .finally(() => {
        if (generation === epoch.current) setLoading(false)
      })
  }, [customer, user?.userId])
  const toggle = async (id: number) => {
    if (!customer) {
      location.hash =
        '#/login?redirect=' + encodeURIComponent(location.hash || '#/')
      return
    }
    if (loading || pendingRef.current.has(id)) return
    const generation = epoch.current,
      active = ids.includes(id)
    pendingRef.current.add(id)
    setPending([...pendingRef.current])
    setError('')
    try {
      await storefrontRequest<void>(
        'account/favorites/' + id,
        active ? 'DELETE' : 'PUT',
      )
      if (generation === epoch.current)
        setIds((prev) =>
          active ? prev.filter((x) => x !== id) : [...new Set([...prev, id])],
        )
    } catch (e) {
      if (generation === epoch.current) setError(String(e))
    } finally {
      if (generation === epoch.current) {
        pendingRef.current.delete(id)
        setPending([...pendingRef.current])
      }
    }
  }
  return (
    <FavoritesContext.Provider value={{ ids, loading, pending, error, toggle }}>
      {children}
    </FavoritesContext.Provider>
  )
}
export function useFavorites() {
  const value = useContext(FavoritesContext)
  if (!value) throw Error('FavoritesProvider missing')
  return value
}
