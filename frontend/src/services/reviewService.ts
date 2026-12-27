import { storefrontRequest } from './storefrontService'
export interface Review {
  rating: number
  comment: string
  createdAt: string
  updatedAt: string
  verifiedPurchase: boolean
}
export interface ReviewList {
  items: Review[]
  totalCount: number
  averageRating: number | null
  page: number
  pageSize: number
  totalPages: number
}
export interface OwnReview {
  eligible: boolean
  review: { rating: number; comment: string } | null
}
export const getReviews = (id: number, page = 1) =>
  storefrontRequest<ReviewList>(
    'books/' + id + '/reviews?page=' + page + '&pageSize=10',
  )
export const getOwnReview = (id: number) =>
  storefrontRequest<OwnReview>('account/reviews/' + id)
export const saveReview = (id: number, rating: number, comment: string) =>
  storefrontRequest<void>('account/reviews/' + id, 'PUT', { rating, comment })
export const deleteReview = (id: number) =>
  storefrontRequest<void>('account/reviews/' + id, 'DELETE')
