import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useAuth } from './useAuth'
import { storefrontRequest } from '../services/storefrontService'
import { FavoritesContext } from './favoritesTypes'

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
    pendingRef.current.clear()
    let active = true

    void (async () => {
      await Promise.resolve()
      if (!active || generation !== epoch.current) return
      setIds([])
      setPending([])
      setError('')
      if (!customer) {
        setLoading(false)
        return
      }
      setLoading(true)
      try {
        const r = await storefrontRequest<number[]>('account/favorites')
        if (active && generation === epoch.current) setIds(r)
      } catch (e) {
        if (active && generation === epoch.current) setError(String(e))
      } finally {
        if (active && generation === epoch.current) setLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [customer, user?.userId])

  const toggle = async (id: number) => {
    if (!customer) {
      window.location.hash =
        '#/login?redirect=' + encodeURIComponent(window.location.hash || '#/')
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
