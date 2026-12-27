import { storefrontRequest } from './storefrontService'
import type { PagedResult } from '../types/book'

export type UserRoleName = 'Customer' | 'Staff' | 'Admin'
export type UserAccountStatus = 'ACTIVE' | 'LOCKED'

export interface AdminUserItem {
  id: number
  fullName: string
  email: string
  phoneNumber: string | null
  role: UserRoleName
  status: UserAccountStatus
  orderCount: number
  createdAt: string
  updatedAt: string
}

export interface AdminUsersQuery {
  search?: string
  role?: UserRoleName | ''
  status?: UserAccountStatus | ''
  page?: number
  pageSize?: number
}

export function getAdminUsers(query: AdminUsersQuery = {}) {
  const params = new URLSearchParams()
  if (query.search?.trim()) params.set('search', query.search.trim())
  if (query.role) params.set('role', query.role)
  if (query.status) params.set('status', query.status)
  if (query.page) params.set('page', String(query.page))
  if (query.pageSize) params.set('pageSize', String(query.pageSize))
  const qs = params.toString()
  return storefrontRequest<PagedResult<AdminUserItem>>(
    `admin/users${qs ? `?${qs}` : ''}`,
  )
}

export function updateAdminUserRole(userId: number, role: UserRoleName) {
  return storefrontRequest<{ userId: number; role: UserRoleName; message: string }>(
    `admin/users/${userId}/role`,
    'PUT',
    { role },
  )
}

export function updateAdminUserStatus(
  userId: number,
  status: UserAccountStatus,
) {
  return storefrontRequest<{
    userId: number
    status: UserAccountStatus
    message: string
  }>(`admin/users/${userId}/status`, 'PATCH', { status })
}
