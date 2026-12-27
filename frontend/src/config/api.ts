/**
 * Centralized API configuration for BOOKLY frontend.
 */
export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') ?? 'http://localhost:5000'

/**
 * Resolves a stored media URL so local server uploads ("/uploads/...") load from API_BASE_URL,
 * while Cloudinary/HTTPS URLs and static frontend assets ("/figma/...") pass through unchanged.
 */
export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return ''
  const trimmed = url.trim()
  if (!trimmed) return ''
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('/figma/')
  ) {
    return trimmed
  }
  if (trimmed.startsWith('/uploads/')) {
    return `${API_BASE_URL}${trimmed}`
  }
  return trimmed
}
