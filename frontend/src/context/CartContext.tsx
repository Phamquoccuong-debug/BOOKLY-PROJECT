import { useState, useEffect, useCallback, useRef, type ReactNode } from 'react'
import { useAuth } from './useAuth'
import {
  addCartItem,
  clearCart as clearCartApi,
  getCart,
  removeCartItem,
  updateCartItem,
} from '../services/cartService'
import { CartContext, type CartActionResult } from './cartTypes'
import type { Cart } from '../types/cart'

const EMPTY_CART: Cart = {
  items: [],
  totalQuantity: 0,
  subtotal: 0,
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, status: authStatus } = useAuth()
  const isCustomer = authStatus === 'authenticated' && user?.role === 'Customer'
  const customerId = isCustomer ? user.userId : null

  const [cart, setCart] = useState<Cart>(EMPTY_CART)
  const [loadedCustomerId, setLoadedCustomerId] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pendingBookIds, setPendingBookIds] = useState<number[]>([])
  const [clearing, setClearing] = useState(false)

  const isMountedRef = useRef(true)
  const sessionVersionRef = useRef(0)
  const fetchIdRef = useRef(0)
  const mutatingRef = useRef(false)
  const pendingBookIdsRef = useRef<Set<number>>(new Set())
  const clearingRef = useRef(false)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const refreshCart = useCallback(async () => {
    if (!isCustomer || customerId === null) {
      if (isMountedRef.current) {
        setCart(EMPTY_CART)
        setLoadedCustomerId(null)
        setLoading(false)
        setError(null)
      }
      return
    }

    const startSession = sessionVersionRef.current
    const reqId = ++fetchIdRef.current
    if (isMountedRef.current) {
      setLoading(true)
      setError(null)
    }

    const res = await getCart()
    if (
      !isMountedRef.current ||
      startSession !== sessionVersionRef.current ||
      reqId !== fetchIdRef.current
    ) {
      return
    }

    if (res.ok) {
      setCart(res.data)
      setError(null)
    } else if (res.code === 'unauthorized' || res.code === 'forbidden') {
      setCart(EMPTY_CART)
      setError(null)
    } else {
      setError(res.message)
    }
    setLoadedCustomerId(customerId)
    setLoading(false)
  }, [isCustomer, customerId])

  useEffect(() => {
    const activeSession = ++sessionVersionRef.current
    fetchIdRef.current++
    mutatingRef.current = false
    pendingBookIdsRef.current.clear()
    clearingRef.current = false

    let cancelled = false

    if (customerId === null) {
      void Promise.resolve().then(() => {
        if (cancelled || !isMountedRef.current || activeSession !== sessionVersionRef.current) {
          return
        }
        setCart(EMPTY_CART)
        setLoadedCustomerId(null)
        setLoading(false)
        setError(null)
        setPendingBookIds([])
        setClearing(false)
      })
      return () => {
        cancelled = true
      }
    }

    const reqId = ++fetchIdRef.current
    void (async () => {
      await Promise.resolve()
      if (cancelled || !isMountedRef.current || activeSession !== sessionVersionRef.current) {
        return
      }
      setLoading(true)
      setError(null)

      const res = await getCart()
      if (
        cancelled ||
        !isMountedRef.current ||
        activeSession !== sessionVersionRef.current ||
        reqId !== fetchIdRef.current
      ) {
        return
      }

      if (res.ok) {
        setCart(res.data)
        setError(null)
      } else if (res.code === 'unauthorized' || res.code === 'forbidden') {
        setCart(EMPTY_CART)
        setError(null)
      } else {
        setError(res.message)
      }
      setLoadedCustomerId(customerId)
      setLoading(false)
    })()

    return () => {
      cancelled = true
    }
  }, [customerId])

  const markBookPending = (bookId: number, active: boolean) => {
    if (active) {
      pendingBookIdsRef.current.add(bookId)
    } else {
      pendingBookIdsRef.current.delete(bookId)
    }
    if (isMountedRef.current) {
      setPendingBookIds(Array.from(pendingBookIdsRef.current))
    }
  }

  const addToCart = useCallback(
    async (bookId: number, quantity = 1): Promise<CartActionResult> => {
      if (!isCustomer || customerId === null) {
        return {
          ok: false,
          code: 'unauthorized',
          message: 'Vui lòng đăng nhập bằng tài khoản khách hàng để thêm vào giỏ.',
        }
      }
      if (mutatingRef.current || clearingRef.current) {
        return { ok: false, message: 'Đang xử lý thao tác giỏ hàng khác. Vui lòng đợi...' }
      }

      const startSession = sessionVersionRef.current
      mutatingRef.current = true
      fetchIdRef.current++
      markBookPending(bookId, true)

      try {
        const res = await addCartItem({ bookId, quantity })
        if (!isMountedRef.current || startSession !== sessionVersionRef.current) {
          return { ok: res.ok }
        }

        if (res.ok) {
          fetchIdRef.current++
          setCart(res.data)
          setLoadedCustomerId(customerId)
          setLoading(false)
          setError(null)
          return { ok: true }
        }

        if (res.code === 'cart_conflict') {
          await refreshCart()
        }
        return { ok: false, code: res.code, message: res.message }
      } finally {
        if (startSession === sessionVersionRef.current) {
          mutatingRef.current = false
          markBookPending(bookId, false)
        }
      }
    },
    [isCustomer, customerId, refreshCart],
  )

  const updateQuantity = useCallback(
    async (bookId: number, quantity: number): Promise<CartActionResult> => {
      if (!isCustomer || customerId === null) {
        return {
          ok: false,
          code: 'unauthorized',
          message: 'Vui lòng đăng nhập bằng tài khoản khách hàng.',
        }
      }
      if (mutatingRef.current || clearingRef.current) {
        return { ok: false, message: 'Đang xử lý thao tác giỏ hàng khác. Vui lòng đợi...' }
      }

      const startSession = sessionVersionRef.current
      mutatingRef.current = true
      fetchIdRef.current++
      markBookPending(bookId, true)

      try {
        const res = await updateCartItem(bookId, { quantity })
        if (!isMountedRef.current || startSession !== sessionVersionRef.current) {
          return { ok: res.ok }
        }

        if (res.ok) {
          fetchIdRef.current++
          setCart(res.data)
          setLoadedCustomerId(customerId)
          setLoading(false)
          setError(null)
          return { ok: true }
        }

        if (res.code === 'cart_conflict' || res.code === 'not_found') {
          await refreshCart()
        }
        return { ok: false, code: res.code, message: res.message }
      } finally {
        if (startSession === sessionVersionRef.current) {
          mutatingRef.current = false
          markBookPending(bookId, false)
        }
      }
    },
    [isCustomer, customerId, refreshCart],
  )

  const removeFromCart = useCallback(
    async (bookId: number): Promise<CartActionResult> => {
      if (!isCustomer || customerId === null) {
        return {
          ok: false,
          code: 'unauthorized',
          message: 'Vui lòng đăng nhập bằng tài khoản khách hàng.',
        }
      }
      if (mutatingRef.current || clearingRef.current) {
        return { ok: false, message: 'Đang xử lý thao tác giỏ hàng khác. Vui lòng đợi...' }
      }

      const startSession = sessionVersionRef.current
      mutatingRef.current = true
      fetchIdRef.current++
      markBookPending(bookId, true)

      try {
        const res = await removeCartItem(bookId)
        if (!isMountedRef.current || startSession !== sessionVersionRef.current) {
          return { ok: res.ok }
        }

        if (res.ok) {
          fetchIdRef.current++
          setCart(res.data)
          setLoadedCustomerId(customerId)
          setLoading(false)
          setError(null)
          return { ok: true }
        }

        if (res.code === 'not_found') {
          await refreshCart()
        }
        return { ok: false, code: res.code, message: res.message }
      } finally {
        if (startSession === sessionVersionRef.current) {
          mutatingRef.current = false
          markBookPending(bookId, false)
        }
      }
    },
    [isCustomer, customerId, refreshCart],
  )

  const clearCart = useCallback(async (): Promise<CartActionResult> => {
    if (!isCustomer || customerId === null) {
      return {
        ok: false,
        code: 'unauthorized',
        message: 'Vui lòng đăng nhập bằng tài khoản khách hàng.',
      }
    }
    if (mutatingRef.current || clearingRef.current || pendingBookIdsRef.current.size > 0) {
      return { ok: false, message: 'Đang xử lý thao tác giỏ hàng khác. Vui lòng đợi...' }
    }

    const startSession = sessionVersionRef.current
    mutatingRef.current = true
    clearingRef.current = true
    fetchIdRef.current++
    if (isMountedRef.current) setClearing(true)

    try {
      const res = await clearCartApi()
      if (!isMountedRef.current || startSession !== sessionVersionRef.current) {
        return { ok: res.ok }
      }

      if (res.ok) {
        fetchIdRef.current++
        setCart(res.data)
        setLoadedCustomerId(customerId)
        setLoading(false)
        setError(null)
        return { ok: true }
      }

      return { ok: false, code: res.code, message: res.message }
    } finally {
      if (startSession === sessionVersionRef.current) {
        mutatingRef.current = false
        clearingRef.current = false
        if (isMountedRef.current) setClearing(false)
      }
    }
  }, [isCustomer, customerId])

  const isInitialCustomerLoad = customerId !== null && loadedCustomerId !== customerId
  const visibleCart = isCustomer && !isInitialCustomerLoad ? cart : EMPTY_CART
  const visibleLoading = isCustomer ? loading || isInitialCustomerLoad : false
  const visibleError = isCustomer && !isInitialCustomerLoad ? error : null

  return (
    <CartContext.Provider
      value={{
        items: visibleCart.items,
        totalQuantity: visibleCart.totalQuantity,
        subtotal: visibleCart.subtotal,
        loading: visibleLoading,
        error: visibleError,
        pendingBookIds,
        clearing,
        refreshCart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}
