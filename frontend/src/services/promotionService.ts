import { storefrontRequest } from './storefrontService'
export type DiscountType = 'FIXED' | 'PERCENT'
export interface Promotion {
  id: number
  code: string
  discountType: DiscountType
  discountValue: number
  minOrderAmount: number
  startAt: string
  endAt: string
  usageLimit: number | null
  usedCount: number
  isActive: boolean
}
export type PublicPromotion = Pick<
  Promotion,
  'code' | 'discountType' | 'discountValue' | 'minOrderAmount' | 'endAt'
>
export type PromotionInput = Omit<Promotion, 'id' | 'usedCount'>
export interface PromotionQuote {
  code: string
  subtotal: number
  shippingFee: number
  discountAmount: number
  totalAmount: number
}
export const getActivePromotions = () =>
  storefrontRequest<PublicPromotion[]>('promotions/active')
export const quotePromotion = (code: string, ids: number[]) =>
  storefrontRequest<PromotionQuote>('promotions/quote', 'POST', {
    code,
    selectedBookIds: ids,
  })
export const getAdminPromotions = () =>
  storefrontRequest<Promotion[]>('admin/promotions')
export const savePromotion = (input: PromotionInput, id?: number) =>
  storefrontRequest<Promotion | void>(
    'admin/promotions' + (id ? '/' + id : ''),
    id ? 'PUT' : 'POST',
    input,
  )
