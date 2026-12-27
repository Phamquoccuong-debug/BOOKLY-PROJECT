import { storefrontRequest } from './storefrontService'

export interface BookPreviewPage {
  id: number
  pageNumber: number
  title: string | null
  content: string | null
  imageUrl: string | null
  updatedAt: string
}

export interface BookPreviewResponse {
  bookId: number
  bookTitle: string
  pages: BookPreviewPage[]
}

export interface SaveBookPreviewPageItem {
  title: string | null
  content: string | null
  imageUrl: string | null
}

export const getPublicBookPreview = (bookId: number) =>
  storefrontRequest<BookPreviewResponse>(`books/${bookId}/preview`)

export const getAdminBookPreview = (bookId: number) =>
  storefrontRequest<BookPreviewResponse>(`admin/books/${bookId}/preview`)

export const saveBookPreviewPages = (
  bookId: number,
  pages: SaveBookPreviewPageItem[],
) =>
  storefrontRequest<BookPreviewResponse>(
    `admin/books/${bookId}/preview`,
    'PUT',
    { pages },
  )
