// ─── Legacy UI demo types (kept for CartContext compatibility) ─────────────────

export type BookCategory =
  | 'All'
  | 'Fiction & Literature'
  | 'Personal Growth'
  | 'Business & Finance'
  | 'Science & Technology'

export type SortOption =
  | 'recommended'
  | 'title-asc'
  | 'price-asc'
  | 'price-desc'

export interface Book {
  id: string
  title: string
  author: string
  category: BookCategory
  categoryVi: string
  price: number
  priceFormatted: string
  label?: string
  labelColor?: {
    bg: string
    text: string
    border: string
  }
  description: string
  descriptionVi: string
  coverBg: string
  coverAccent: string
}

// ─── Real Backend Book API Contracts ──────────────────────────────────────────

export interface PagedResult<T> {
  items: T[]
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
}

export interface AuthorSummary {
  id: number
  name: string
}

export interface PublisherSummary {
  id: number
  name: string
}

export interface BookListItem {
  id: number
  title: string
  price: number
  coverImageUrl: string | null
  categoryId: number
  categoryName: string
  categorySlug: string
  authors: string[]
  availableStock: number
  reviewCount?: number
  averageRating?: number | null
  soldQuantity?: number
}

export interface BookDetail {
  id: number
  title: string
  isbn: string | null
  description: string | null
  price: number
  coverImageUrl: string | null
  publicationYear: number | null
  pages: number | null
  categoryId: number
  categoryName: string
  categorySlug: string
  publisherId: number | null
  publisherName: string | null
  authors: AuthorSummary[]
  availableStock: number
  reviewCount?: number
  averageRating?: number | null
  soldQuantity?: number
  hasPreview?: boolean
  previewPageCount?: number
  createdAt: string
  updatedAt: string
}

export type BookSortOption =
  | 'newest'
  | 'title_asc'
  | 'price_asc'
  | 'price_desc'
  | 'best_selling'

export interface BookQueryParams {
  search?: string
  categoryId?: number
  categorySlug?: string
  sort?: BookSortOption
  page?: number
  pageSize?: number
}

export type BookServiceErrorCode =
  | 'not_found'
  | 'validation_error'
  | 'unauthorized'
  | 'forbidden'
  | 'isbn_conflict'
  | 'csrf_error'
  | 'network_error'
  | 'server_error'

export type BookServiceResult<T> =
  | {
      ok: true
      data: T
    }
  | {
      ok: false
      status: number
      code: BookServiceErrorCode
      message: string
      errors?: string[]
    }

// ─── Admin / Staff Book Management Contracts ──────────────────────────────────

export type BookStatus = 'ACTIVE' | 'HIDDEN'

export interface BookManagement {
  id: number
  title: string
  isbn: string | null
  description: string | null
  price: number
  categoryId: number
  categoryName: string
  publisherId: number | null
  publisherName: string | null
  authorIds: number[]
  authors: AuthorSummary[]
  coverImageUrl: string | null
  publicationYear: number | null
  pages: number | null
  status: BookStatus
  quantityOnHand: number
  quantityReserved: number
  availableStock: number
  reviewCount?: number
  averageRating?: number | null
  soldQuantity?: number
  hasPreview?: boolean
  previewPageCount?: number
  createdAt: string
  updatedAt: string
}

export interface AdminBookQueryParams {
  search?: string
  categoryId?: number
  status?: BookStatus
  page?: number
  pageSize?: number
}

export interface CreateBookPayload {
  title: string
  isbn?: string | null
  description?: string | null
  price: number
  categoryId: number
  publisherId?: number | null
  publisherName?: string | null
  authorIds?: number[] | null
  authorNames?: string[] | null
  coverImageUrl?: string | null
  publicationYear?: number | null
  pages?: number | null
}

export interface UpdateBookBasicPayload {
  title: string
  isbn?: string | null
  description?: string | null
  publisherId?: number | null
  publisherName?: string | null
  authorIds?: number[] | null
  authorNames?: string[] | null
  coverImageUrl?: string | null
  publicationYear?: number | null
  pages?: number | null
}

export interface UpdateBookAdminPayload extends UpdateBookBasicPayload {
  price: number
  categoryId: number
}

export interface UpdateBookStatusPayload {
  status: BookStatus
}
