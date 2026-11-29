/**
 * Centralized API configuration for BOOKLY frontend.
 */
export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') ?? 'http://localhost:5000'
