/**
 * TypeScript contracts matching ASP.NET Core Cart DTOs (VND currency, long integers).
 */

export const MAX_CART_ITEM_QUANTITY = 999

export interface CartItem {
  bookId: number
  title: string
  isbn: string | null
  coverImageUrl: string | null
  unitPrice: number
  quantity: number
  lineTotal: number
  availableStock: number
  bookStatus: string
  isAvailable: boolean
}

export interface Cart {
  items: CartItem[]
  totalQuantity: number
  subtotal: number
}

export interface AddCartItemPayload {
  bookId: number
  quantity: number
}

export interface UpdateCartItemPayload {
  quantity: number
}

export type CartServiceErrorCode =
  | 'validation_error'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'cart_conflict'
  | 'csrf_error'
  | 'network_error'
  | 'server_error'

export type CartServiceResult<T> =
  | {
      ok: true
      data: T
    }
  | {
      ok: false
      status: number
      code: CartServiceErrorCode
      message: string
      errors?: string[]
    }
