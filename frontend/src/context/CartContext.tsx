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
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pendingBookIds, setPendingBookIds] = useState<number[]>([])
  const [clearing, setClearing] = useState(false)

  const isMountedRef = useRef(true)
  const fetchIdRef = useRef(0)
  const pendingBookIdsRef = useRef<Set<number>>(new Set())
  const clearingRef = useRef(false)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const refreshCart = useCallback(async () => {
    if (!isCustomer) {
      if (isMountedRef.current) {
        setCart(EMPTY_CART)
        setLoading(false)
        setError(null)
      }
      return
    }

    const reqId = ++fetchIdRef.current
    if (isMountedRef.current) {
      setLoading(true)
      setError(null)
    }

    const res = await getCart()
    if (!isMountedRef.current || reqId !== fetchIdRef.current) return

    if (res.ok) {
      setCart(res.data)
      setError(null)
    } else if (res.code === 'unauthorized' || res.code === 'forbidden') {
      setCart(EMPTY_CART)
      setError(null)
    } else {
      setError(res.message)
    }
    setLoading(false)
  }, [isCustomer])

  useEffect(() => {
    if (customerId === null) {
      fetchIdRef.current++
      pendingBookIdsRef.current.clear()
      clearingRef.current = false
      return
    }

    let cancelled = false
    const reqId = ++fetchIdRef.current
    void (async () => {
      const res = await getCart()
      if (cancelled || !isMountedRef.current || reqId !== fetchIdRef.current) return
      if (res.ok) {
        setCart(res.data)
        setError(null)
      } else if (res.code === 'unauthorized' || res.code === 'forbidden') {
        setCart(EMPTY_CART)
        setError(null)
      } else {
        setError(res.message)
      }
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
      if (!isCustomer) {
        return {
          ok: false,
          code: 'unauthorized',
          message: 'Vui lòng đăng nhập bằng tài khoản khách hàng để thêm vào giỏ.',
        }
      }
      if (pendingBookIdsRef.current.has(bookId)) {
        return { ok: false, message: 'Đang xử lý thao tác trước đó...' }
      }

      markBookPending(bookId, true)
      try {
        const res = await addCartItem({ bookId, quantity })
        if (!isMountedRef.current) return { ok: res.ok }

        if (res.ok) {
          setCart(res.data)
          setError(null)
          return { ok: true }
        }

        if (res.code === 'cart_conflict') {
          await refreshCart()
        }
        return { ok: false, code: res.code, message: res.message }
      } finally {
        markBookPending(bookId, false)
      }
    },
    [isCustomer, refreshCart],
  )

  const updateQuantity = useCallback(
    async (bookId: number, quantity: number): Promise<CartActionResult> => {
      if (!isCustomer) {
        return {
          ok: false,
          code: 'unauthorized',
          message: 'Vui lòng đăng nhập bằng tài khoản khách hàng.',
        }
      }
      if (pendingBookIdsRef.current.has(bookId)) {
        return { ok: false, message: 'Đang cập nhật số lượng...' }
      }

      markBookPending(bookId, true)
      try {
        const res = await updateCartItem(bookId, { quantity })
        if (!isMountedRef.current) return { ok: res.ok }

        if (res.ok) {
          setCart(res.data)
          setError(null)
          return { ok: true }
        }

        if (res.code === 'cart_conflict' || res.code === 'not_found') {
          await refreshCart()
        }
        return { ok: false, code: res.code, message: res.message }
      } finally {
        markBookPending(bookId, false)
      }
    },
    [isCustomer, refreshCart],
  )

  const removeFromCart = useCallback(
    async (bookId: number): Promise<CartActionResult> => {
      if (!isCustomer) {
        return {
          ok: false,
          code: 'unauthorized',
          message: 'Vui lòng đăng nhập bằng tài khoản khách hàng.',
        }
      }
      if (pendingBookIdsRef.current.has(bookId)) {
        return { ok: false, message: 'Đang xóa sản phẩm...' }
      }

      markBookPending(bookId, true)
      try {
        const res = await removeCartItem(bookId)
        if (!isMountedRef.current) return { ok: res.ok }

        if (res.ok) {
          setCart(res.data)
          setError(null)
          return { ok: true }
        }

        if (res.code === 'not_found') {
          await refreshCart()
        }
        return { ok: false, code: res.code, message: res.message }
      } finally {
        markBookPending(bookId, false)
      }
    },
    [isCustomer, refreshCart],
  )

  const clearCart = useCallback(async (): Promise<CartActionResult> => {
    if (!isCustomer) {
      return {
        ok: false,
        code: 'unauthorized',
        message: 'Vui lòng đăng nhập bằng tài khoản khách hàng.',
      }
    }
    if (clearingRef.current) {
      return { ok: false, message: 'Đang xóa giỏ hàng...' }
    }

    clearingRef.current = true
    if (isMountedRef.current) setClearing(true)
    try {
      const res = await clearCartApi()
      if (!isMountedRef.current) return { ok: res.ok }

      if (res.ok) {
        setCart(res.data)
        setError(null)
        return { ok: true }
      }

      return { ok: false, code: res.code, message: res.message }
    } finally {
      clearingRef.current = false
      if (isMountedRef.current) setClearing(false)
    }
  }, [isCustomer])

  const visibleCart = isCustomer ? cart : EMPTY_CART
  const visibleLoading = isCustomer ? loading : false
  const visibleError = isCustomer ? error : null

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
