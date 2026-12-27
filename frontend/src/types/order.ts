import type { PagedResult } from './book'

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'SHIPPING'
  | 'COMPLETED'
  | 'CANCELLED'

export type PaymentStatus =
  | 'PENDING'
  | 'PAID'
  | 'FAILED'
  | 'CANCELLED'
  | 'EXPIRED'

export type PaymentMethod = 'COD' | 'VNPAY'

export type AdminTargetOrderStatus =
  | 'PROCESSING'
  | 'SHIPPING'
  | 'COMPLETED'
  | 'CANCELLED'

export type MockVnpayOutcome = 'PAID' | 'FAILED'

export interface CheckoutRequestPayload {
  receiverName: string
  receiverPhone: string
  province: string
  district: string
  ward: string
  addressLine: string
  paymentMethod: PaymentMethod
  selectedBookIds?: number[]
  promotionCode?: string
}

export interface OrderItemDto {
  id: number
  bookId: number
  bookTitleSnapshot: string
  unitPrice: number
  quantity: number
  lineTotal: number
}

export interface PaymentSummaryDto {
  paymentId: number
  method: PaymentMethod
  amount: number
  status: PaymentStatus
  requiresReview: boolean
  paidAt: string | null
  txnRef: string | null
  expiredAt: string | null
}

export interface OrderSummaryDto {
  id: number
  orderCode: string
  receiverName: string
  receiverPhone: string
  orderStatus: OrderStatus
  paymentStatus: PaymentStatus
  paymentMethod: PaymentMethod
  totalItems: number
  subtotal: number
  shippingFee: number
  discountAmount: number
  totalAmount: number
  requiresReview: boolean
  expiresAt: string | null
  paidAt: string | null
  createdAt: string
}

export interface OrderDetailDto {
  id: number
  orderCode: string
  receiverName: string
  receiverPhone: string
  province: string
  district: string
  ward: string
  addressLine: string
  subtotal: number
  shippingFee: number
  discountAmount: number
  totalAmount: number
  orderStatus: OrderStatus
  paymentStatus: PaymentStatus
  expiresAt: string | null
  paidAt: string | null
  createdAt: string
  updatedAt: string
  items: OrderItemDto[]
  payment: PaymentSummaryDto
}

export interface OrderQueryParams {
  orderStatus?: OrderStatus
  page?: number
  pageSize?: number
}

export interface AdminOrderQueryParams {
  search?: string
  orderStatus?: OrderStatus
  paymentStatus?: PaymentStatus
  paymentMethod?: PaymentMethod
  requiresReview?: boolean
  page?: number
  pageSize?: number
}

export interface ShippingFeeDto {
  key: string
  shippingFee: number
  description: string | null
  updatedAt: string
}

export type OrderServiceErrorCode =
  | 'validation_error'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'order_conflict'
  | 'configuration_error'
  | 'csrf_error'
  | 'network_error'
  | 'server_error'

export type OrderServiceResult<T> =
  | { ok: true; data: T }
  | {
      ok: false
      status: number
      code: OrderServiceErrorCode
      message: string
      errors?: string[]
    }

export type PagedOrdersResult = PagedResult<OrderSummaryDto>
