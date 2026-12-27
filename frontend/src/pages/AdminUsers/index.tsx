import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../context/useAuth'
import { formatDateTimeVi } from '../../services/orderService'
import {
  getAdminUsers,
  updateAdminUserRole,
  updateAdminUserStatus,
  type AdminUserItem,
  type UserAccountStatus,
  type UserRoleName,
} from '../../services/userService'

const ROLE_OPTIONS: Array<{ value: UserRoleName; label: string }> = [
  { value: 'Customer', label: 'Khách hàng (Customer)' },
  { value: 'Staff', label: 'Nhân viên (Staff)' },
  { value: 'Admin', label: 'Quản trị viên (Admin)' },
]

function getRoleBadgeClass(role: UserRoleName): string {
  switch (role) {
    case 'Admin':
      return 'bg-[#FFF0ED] text-[#B83A2E] border-[#F65D4E]/40'
    case 'Staff':
      return 'bg-[#FEFCE8] text-[#854D0E] border-[#FDE047]'
    default:
      return 'bg-[#FAF7F2] text-[#374151] border-[#E8E1D8]'
  }
}

export function AdminUsersPage() {
  const { user: currentUser, status: authStatus } = useAuth()
  const isAdmin = authStatus === 'authenticated' && currentUser?.role === 'Admin'

  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<UserRoleName | ''>('')
  const [statusFilter, setStatusFilter] = useState<UserAccountStatus | ''>('')
  const [page, setPage] = useState(1)

  const [users, setUsers] = useState<AdminUserItem[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const [pendingRoleChange, setPendingRoleChange] = useState<{
    target: AdminUserItem
    nextRole: UserRoleName
  } | null>(null)
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    target: AdminUserItem
    nextStatus: UserAccountStatus
  } | null>(null)
  const [mutatingId, setMutatingId] = useState<number | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  const loadUsers = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await getAdminUsers({
        search: debouncedSearch || undefined,
        role: roleFilter,
        status: statusFilter,
        page,
        pageSize: 15,
      })
      setUsers(res.items)
      setTotalCount(res.totalCount)
      setTotalPages(res.totalPages)
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Không thể tải danh sách tài khoản.',
      )
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch, roleFilter, statusFilter, page])

  useEffect(() => {
    if (!isAdmin) return
    let active = true
    void Promise.resolve().then(() => {
      if (active) void loadUsers()
    })
    return () => {
      active = false
    }
  }, [isAdmin, loadUsers])

  const executeRoleChange = async () => {
    if (!pendingRoleChange) return
    const { target, nextRole } = pendingRoleChange
    setMutatingId(target.id)
    setFeedback(null)
    try {
      const res = await updateAdminUserRole(target.id, nextRole)
      setPendingRoleChange(null)
      setFeedback({ type: 'success', text: res.message })
      await loadUsers()
    } catch (e) {
      setFeedback({
        type: 'error',
        text: e instanceof Error ? e.message : 'Không thể đổi vai trò.',
      })
    } finally {
      setMutatingId(null)
    }
  }

  const executeStatusChange = async () => {
    if (!pendingStatusChange) return
    const { target, nextStatus } = pendingStatusChange
    setMutatingId(target.id)
    setFeedback(null)
    try {
      const res = await updateAdminUserStatus(target.id, nextStatus)
      setPendingStatusChange(null)
      setFeedback({ type: 'success', text: res.message })
      await loadUsers()
    } catch (e) {
      setFeedback({
        type: 'error',
        text:
          e instanceof Error ? e.message : 'Không thể đổi trạng thái tài khoản.',
      })
    } finally {
      setMutatingId(null)
    }
  }

  if (authStatus === 'loading') {
    return (
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <div className="max-w-7xl mx-auto rounded-xl border border-[#E8E1D8] bg-white p-10 animate-pulse h-40" />
      </main>
    )
  }

  if (!isAdmin) {
    return (
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <div className="max-w-xl mx-auto mt-8 rounded-xl border border-[#E8E1D8] bg-white p-8 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B83A2E]">
            Yêu cầu quyền quản trị viên
          </p>
          <h1 className="text-2xl font-bold text-[#1E1E1E]">
            Chỉ Quản trị viên (Admin) được phân quyền tài khoản
          </h1>
          <a
            href="#/login?redirect=%23%2Fadmin%2Fusers"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] text-white text-sm font-semibold"
          >
            Đăng nhập
          </a>
        </div>
      </main>
    )
  }

  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B83A2E]">
              Quản trị hệ thống BooKory
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1E1E1E]">
              Tài khoản &amp; Phân quyền
            </h1>
            <p className="text-sm text-[#666666]">
              Cấp quyền Nhân viên / Quản trị viên hoặc khóa tài khoản vi phạm. Mọi thay đổi quyền đều tự động thu hồi phiên đăng nhập cũ.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadUsers()}
            disabled={loading}
            className="self-start sm:self-auto px-4 py-2.5 rounded-xl border border-[#E8E1D8] bg-white hover:border-[#F65D4E] hover:text-[#B83A2E] text-xs font-semibold text-[#1E1E1E] disabled:opacity-50 cursor-pointer"
          >
            Làm mới
          </button>
        </div>

        {/* Filter bar */}
        <section className="rounded-xl bg-white border border-[#E8E1D8] p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 shadow-xs">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo họ tên, email hoặc số điện thoại..."
            aria-label="Tìm tài khoản"
            className="sm:col-span-6 px-3.5 py-2.5 text-xs bg-[#FAF7F2] border border-[#E8E1D8] rounded-xl focus:outline-hidden focus:bg-white focus:border-[#F65D4E]"
          />

          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value as UserRoleName | '')
              setPage(1)
            }}
            aria-label="Lọc vai trò"
            className="sm:col-span-3 px-3 py-2.5 text-xs bg-[#FAF7F2] border border-[#E8E1D8] rounded-xl"
          >
            <option value="">Tất cả vai trò</option>
            {ROLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as UserAccountStatus | '')
              setPage(1)
            }}
            aria-label="Lọc trạng thái tài khoản"
            className="sm:col-span-3 px-3 py-2.5 text-xs bg-[#FAF7F2] border border-[#E8E1D8] rounded-xl"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hoạt động (ACTIVE)</option>
            <option value="LOCKED">Đã khóa (LOCKED)</option>
          </select>
        </section>

        {feedback && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium ${
              feedback.type === 'success'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                : 'bg-[#FFF0ED] border-[#F65D4E]/40 text-[#B83A2E]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-[#666666] px-1">
          <span>
            Tổng cộng <strong className="text-[#1E1E1E]">{totalCount}</strong>{' '}
            tài khoản
          </span>
          <span>
            Trang {page} / {Math.max(1, totalPages)}
          </span>
        </div>

        <div className="rounded-xl border border-[#E8E1D8] bg-white overflow-hidden shadow-xs">
          {loading ? (
            <div className="p-10 text-center text-sm text-[#666666]">
              Đang tải danh sách tài khoản...
            </div>
          ) : error ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-[#B83A2E]">{error}</p>
              <button
                type="button"
                onClick={() => void loadUsers()}
                className="px-4 py-2 rounded-xl bg-[#F65D4E] text-white text-xs font-semibold cursor-pointer"
              >
                Thử lại
              </button>
            </div>
          ) : users.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#666666]">
              Không tìm thấy tài khoản nào khớp bộ lọc.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#FAF7F2] border-b border-[#E8E1D8] text-xs font-semibold uppercase text-[#666666]">
                    <th className="py-3.5 px-4">Người dùng</th>
                    <th className="py-3.5 px-4">Vai trò</th>
                    <th className="py-3.5 px-4">Trạng thái</th>
                    <th className="py-3.5 px-4 text-center">Đơn hàng</th>
                    <th className="py-3.5 px-4">Ngày tạo</th>
                    <th className="py-3.5 px-4 text-right">Phân quyền &amp; Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E1D8]">
                  {users.map((item) => {
                    const isSelf = currentUser?.userId === item.id
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-[#FAF7F2]/60 transition-colors"
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#1E1E1E]">
                              {item.fullName}
                            </span>
                            {isSelf && (
                              <span className="px-2 py-0.5 rounded-full bg-[#F6EDE0] text-[#B83A2E] text-[10px] font-bold">
                                Bạn
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#666666] mt-0.5">
                            {item.email}
                            {item.phoneNumber ? ` • ${item.phoneNumber}` : ''}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getRoleBadgeClass(item.role)}`}
                          >
                            {item.role}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              item.status === 'ACTIVE'
                                ? 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]'
                                : 'bg-[#FFF0ED] text-[#B83A2E] border-[#F65D4E]/40'
                            }`}
                          >
                            {item.status === 'ACTIVE' ? 'Hoạt động' : 'Đã khóa'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center font-semibold tabular-nums text-[#374151]">
                          {item.orderCount}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#666666]">
                          {formatDateTimeVi(item.createdAt)}
                        </td>
                        <td className="py-3.5 px-4">
                          {isSelf ? (
                            <p className="text-right text-xs text-[#8C847A] italic">
                              Đang đăng nhập
                            </p>
                          ) : (
                            <div className="flex items-center justify-end gap-2">
                              <select
                                aria-label={`Đổi vai trò của ${item.fullName}`}
                                value={item.role}
                                disabled={mutatingId === item.id}
                                onChange={(e) => {
                                  const nextRole = e.target.value as UserRoleName
                                  if (nextRole !== item.role) {
                                    setPendingRoleChange({
                                      target: item,
                                      nextRole,
                                    })
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-[#E8E1D8] bg-white text-xs font-semibold text-[#1E1E1E] cursor-pointer"
                              >
                                <option value="Customer">Customer</option>
                                <option value="Staff">Staff</option>
                                <option value="Admin">Admin</option>
                              </select>

                              <button
                                type="button"
                                disabled={mutatingId === item.id}
                                onClick={() =>
                                  setPendingStatusChange({
                                    target: item,
                                    nextStatus:
                                      item.status === 'ACTIVE'
                                        ? 'LOCKED'
                                        : 'ACTIVE',
                                  })
                                }
                                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                                  item.status === 'ACTIVE'
                                    ? 'border-[#F65D4E]/40 bg-[#FFF0ED] text-[#B83A2E] hover:bg-[#F65D4E] hover:text-white'
                                    : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#15803D] hover:bg-[#15803D] hover:text-white'
                                }`}
                              >
                                {item.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa'}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3.5 py-2 rounded-xl border border-[#E8E1D8] bg-white text-xs font-semibold disabled:opacity-45 cursor-pointer"
            >
              Trước
            </button>
            <span className="text-xs font-semibold text-[#1E1E1E]">
              Trang {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3.5 py-2 rounded-xl border border-[#E8E1D8] bg-white text-xs font-semibold disabled:opacity-45 cursor-pointer"
            >
              Sau
            </button>
          </div>
        )}
      </div>

      {/* Confirm Role Change Modal */}
      {pendingRoleChange && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-role-title"
        >
          <div className="w-full max-w-md bg-white rounded-xl border border-[#E8E1D8] p-6 space-y-5 shadow-xl">
            <div className="space-y-2">
              <h2 id="confirm-role-title" className="text-lg font-bold text-[#1E1E1E]">
                Xác nhận thay đổi vai trò
              </h2>
              <p className="text-sm text-[#4B5563] leading-relaxed">
                Chuyển vai trò của{' '}
                <strong className="text-[#1E1E1E]">
                  {pendingRoleChange.target.fullName}
                </strong>{' '}
                ({pendingRoleChange.target.email}) từ{' '}
                <strong>{pendingRoleChange.target.role}</strong> sang{' '}
                <strong className="text-[#B83A2E]">
                  {pendingRoleChange.nextRole}
                </strong>
                ? Phiên đăng nhập hiện tại của tài khoản này sẽ bị thu hồi ngay.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingRoleChange(null)}
                disabled={mutatingId === pendingRoleChange.target.id}
                className="px-4 py-2 rounded-xl border border-[#E8E1D8] bg-white text-xs font-semibold text-[#1E1E1E] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void executeRoleChange()}
                disabled={mutatingId === pendingRoleChange.target.id}
                className="px-5 py-2 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {mutatingId === pendingRoleChange.target.id
                  ? 'Đang lưu...'
                  : 'Xác nhận đổi vai trò'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Status Change Modal */}
      {pendingStatusChange && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-status-title"
        >
          <div className="w-full max-w-md bg-white rounded-xl border border-[#E8E1D8] p-6 space-y-5 shadow-xl">
            <div className="space-y-2">
              <h2 id="confirm-status-title" className="text-lg font-bold text-[#1E1E1E]">
                {pendingStatusChange.nextStatus === 'LOCKED'
                  ? 'Xác nhận khóa tài khoản'
                  : 'Xác nhận mở khóa tài khoản'}
              </h2>
              <p className="text-sm text-[#4B5563] leading-relaxed">
                Bạn có chắc chắn muốn{' '}
                <strong>
                  {pendingStatusChange.nextStatus === 'LOCKED'
                    ? 'khóa'
                    : 'mở khóa'}
                </strong>{' '}
                tài khoản{' '}
                <strong className="text-[#1E1E1E]">
                  {pendingStatusChange.target.email}
                </strong>
                ?
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingStatusChange(null)}
                disabled={mutatingId === pendingStatusChange.target.id}
                className="px-4 py-2 rounded-xl border border-[#E8E1D8] bg-white text-xs font-semibold text-[#1E1E1E] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void executeStatusChange()}
                disabled={mutatingId === pendingStatusChange.target.id}
                className={`px-5 py-2 rounded-xl text-white text-xs font-semibold disabled:opacity-50 cursor-pointer ${
                  pendingStatusChange.nextStatus === 'LOCKED'
                    ? 'bg-[#B83A2E] hover:bg-[#992D23]'
                    : 'bg-[#15803D] hover:bg-[#166534]'
                }`}
              >
                {mutatingId === pendingStatusChange.target.id
                  ? 'Đang xử lý...'
                  : 'Xác nhận'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
