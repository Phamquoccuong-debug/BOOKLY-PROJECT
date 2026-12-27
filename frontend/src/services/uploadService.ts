import { API_BASE_URL } from '../config/api'
import { fetchCsrfToken } from './authService'

export type UploadFolder = 'books' | 'previews' | 'banners'

export interface ImageUploadResult {
  url: string
  provider: string
  folder: string
  fileName: string
  sizeBytes: number
  contentType: string
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp']

export async function uploadImage(
  file: File,
  folder: UploadFolder,
): Promise<ImageUploadResult> {
  if (!file || file.size <= 0) {
    throw new Error('Vui lòng chọn tệp ảnh hợp lệ.')
  }

  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Dung lượng ảnh vượt quá giới hạn 5 MB.')
  }

  const lowerName = file.name.toLowerCase()
  const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))
  if (!hasAllowedExt) {
    throw new Error('Chỉ hỗ trợ ảnh định dạng JPG, JPEG, PNG hoặc WebP.')
  }

  const csrf = await fetchCsrfToken()
  if (!csrf) {
    throw new Error('Không thể xác minh phiên làm việc. Vui lòng đăng nhập lại.')
  }

  const formData = new FormData()
  formData.append('file', file)
  formData.append('folder', folder)

  const response = await fetch(`${API_BASE_URL}/api/admin/uploads/image`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      [csrf.headerName || 'X-CSRF-TOKEN']: csrf.csrfToken,
    },
    body: formData,
  })

  if (!response.ok) {
    const error = await response.json().catch(() => null)
    throw new Error(
      error?.message || `Tải ảnh lên thất bại (HTTP ${response.status}).`,
    )
  }

  return response.json() as Promise<ImageUploadResult>
}
