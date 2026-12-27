/**
 * TypeScript contracts matching ASP.NET Core Inventory DTOs.
 */

export type StockStatusFilter = 'all' | 'in_stock' | 'low_stock' | 'out_of_stock'

export type InventoryLogReason =
  | 'IMPORT'
  | 'ADJUST'
  | 'ORDER_RESERVE'
  | 'ORDER_RELEASE'
  | 'ORDER_CONFIRM'

export interface InventoryItem {
  bookId: number
  title: string
  isbn: string | null
  coverImageUrl: string | null
  categoryId: number
  categoryName: string
  bookStatus: string
  quantityOnHand: number
  quantityReserved: number
  availableStock: number
  lowStockThreshold: number
  isLowStock: boolean
  updatedAt: string
}

export interface InventoryLog {
  id: number
  bookId: number
  changeQty: number
  quantityOnHandChange: number
  quantityReservedChange: number
  reason: InventoryLogReason | string
  orderId: number | null
  createdBy: number | null
  createdByName: string | null
  createdByEmail: string | null
  createdAt: string
}

export interface InventoryQueryParams {
  search?: string
  categoryId?: number
  stockStatus?: StockStatusFilter
  page?: number
  pageSize?: number
}

export interface ImportInventoryPayload {
  importQuantity: number
}

export interface AdjustInventoryPayload {
  newQuantityOnHand: number
}

export interface UpdateLowStockThresholdPayload {
  lowStockThreshold: number
}

export type InventoryServiceErrorCode =
  | 'not_found'
  | 'validation_error'
  | 'unauthorized'
  | 'forbidden'
  | 'inventory_conflict'
  | 'csrf_error'
  | 'network_error'
  | 'server_error'

export type InventoryServiceResult<T> =
  | {
      ok: true
      data: T
    }
  | {
      ok: false
      status: number
      code: InventoryServiceErrorCode
      message: string
      errors?: string[]
    }
