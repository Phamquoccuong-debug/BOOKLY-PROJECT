/**
 * TypeScript contracts matching ASP.NET Core Category DTOs.
 */

export interface CategoryResponse {
  id: number
  name: string
  slug: string
}

export interface CategoryManagement {
  id: number
  name: string
  slug: string
  isActive: boolean
  createdAt: string
  booksCount: number
}

export interface CreateCategoryPayload {
  name: string
  slug?: string | null
}

export interface UpdateCategoryPayload {
  name: string
  slug: string
}

export interface UpdateCategoryStatusPayload {
  isActive: boolean
}

export type CategoryErrorCode =
  | 'validation_error'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'slug_conflict'
  | 'csrf_error'
  | 'network_error'
  | 'server_error'

export type CategoryServiceResult<T> =
  | {
      ok: true
      data: T
    }
  | {
      ok: false
      status: number
      code: CategoryErrorCode
      message: string
      errors?: string[]
    }
