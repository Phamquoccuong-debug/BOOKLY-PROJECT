import { createContext } from 'react'
import type { CartItem, CartServiceErrorCode } from '../types/cart'

export interface CartActionResult {
  ok: boolean
  message?: string
  code?: CartServiceErrorCode
}

export interface CartContextValue {
  items: CartItem[]
  totalQuantity: number
  subtotal: number
  loading: boolean
  error: string | null
  pendingBookIds: number[]
  clearing: boolean
  refreshCart: () => Promise<void>
  addToCart: (bookId: number, quantity?: number) => Promise<CartActionResult>
  updateQuantity: (bookId: number, quantity: number) => Promise<CartActionResult>
  removeFromCart: (bookId: number) => Promise<CartActionResult>
  clearCart: () => Promise<CartActionResult>
}

export const CartContext = createContext<CartContextValue | null>(null)
