import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useAuth } from '../../context/useAuth'
import {
  getProfile,
  updateProfile,
  changePassword,
  getAddresses,
  saveAddress,
  deleteAddress,
  type Profile,
  type Address,
} from '../../services/accountService'
import { MyOrdersPage } from '../Orders'
const blank: Address = {
  id: 0,
  receiverName: '',
  phone: '',
  province: '',
  district: '',
  ward: '',
  addressLine: '',
  isDefault: false,
}
type Section = 'profile' | 'orders' | 'addresses' | 'favorites'
const sections: [Section, string, string][] = [
  ['profile', 'Thông tin cá nhân', '#/account'],
  ['orders', 'Lịch sử đơn hàng', '#/orders'],
  ['addresses', 'Sổ địa chỉ', '#/addresses'],
  ['favorites', 'Sách yêu thích', '#/favorites'],
]
export function AccountPage({
  section = 'profile',
  children,
}: {
  section?: Section
  children?: ReactNode
}) {
  const { user, status, refreshUser, logout } = useAuth()
  const [profile, setProfile] = useState<Profile>({
    fullName: '',
    email: '',
    phoneNumber: null,
  })
  const [addresses, setAddresses] = useState<Address[]>([])
  const [edit, setEdit] = useState<Address | null>(null)
  const [editing, setEditing] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' })
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const customer = status === 'authenticated' && user?.role === 'Customer'
  useEffect(() => {
    if (!customer) return
    let active = true
    async function load() {
      setLoading(true)
      setMessage('')
      try {
        if (section === 'profile') {
          const [p, a] = await Promise.all([getProfile(), getAddresses()])
          if (active) {
            setProfile(p)
            setAddresses(a)
          }
        } else if (section === 'addresses') {
          const a = await getAddresses()
          if (active) setAddresses(a)
        }
      } catch (e) {
        if (active) setMessage(String(e))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [customer, user?.userId, section])
  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setMessage('')
    try {
      await action()
    } catch (e) {
      setMessage(String(e))
    } finally {
      setBusy(false)
    }
  }
  if (status === 'loading')
    return <main className="bk-wrap bk-section">Đang tải tài khoản…</main>
  if (!customer || !user)
    return (
      <main className="bk-wrap bk-section">
        <h2>Vui lòng đăng nhập tài khoản khách hàng</h2>
        <a
          className="bk-primary"
          href={'#/login?redirect=' + encodeURIComponent(location.hash)}
        >
          Đăng nhập
        </a>
      </main>
    )
  const profileSubmit = (e: FormEvent) => {
    e.preventDefault()
    void run(async () => {
      await updateProfile({
        fullName: profile.fullName,
        phoneNumber: profile.phoneNumber || null,
      })
      await refreshUser()
      setEditing(false)
      setMessage('Đã lưu thông tin cá nhân.')
    })
  }
  const passwordSubmit = (e: FormEvent) => {
    e.preventDefault()
    void run(async () => {
      await changePassword(pw)
      setPw({ currentPassword: '', newPassword: '' })
      await refreshUser()
      location.hash = '#/login'
    })
  }
  const addressSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!edit) return
    void run(async () => {
      await saveAddress(edit)
      setAddresses(await getAddresses())
      setEdit(null)
      setMessage('Đã lưu địa chỉ giao hàng.')
    })
  }
  return (
    <main className="bk-account-bg">
      <div className="bk-wrap bk-breadcrumb">
        <a href="#/">Trang chủ</a> / Tài khoản của tôi
      </div>
      <div className="bk-wrap bk-account">
        <aside className="bk-account-side">
          <div className="bk-avatar">
            {user.fullName.slice(0, 2).toUpperCase()}
          </div>
          <p>KHÁCH HÀNG</p>
          <h3>{user.fullName}</h3>
          {sections.map(([k, label, href]) => (
            <a key={k} className={section === k ? 'active' : ''} href={href}>
              {label}
            </a>
          ))}
          <button
            onClick={() =>
              void run(async () => {
                const r = await logout()
                if (!r.success) throw Error(r.message)
                location.hash = '#/'
              })
            }
          >
            Đăng xuất
          </button>
        </aside>
        <section className="bk-account-content">
          {message && (
            <p role="status" className="bk-notice">
              {message}
            </p>
          )}
          {section === 'orders' ? (
            <MyOrdersPage />
          ) : section === 'favorites' ? (
            children || (
              <div className="bk-panel">
                <h1>Sách yêu thích</h1>
                <p>Chưa tải danh sách.</p>
              </div>
            )
          ) : loading ? (
            <p>Đang tải…</p>
          ) : section === 'addresses' ? (
            <>
              <h1>Sổ địa chỉ</h1>
              <button
                className="bk-primary"
                onClick={() => setEdit({ ...blank })}
              >
                Thêm địa chỉ
              </button>
              {addresses.map((a) => (
                <div className="bk-panel" key={a.id}>
                  <b>
                    {a.receiverName} · {a.phone}
                  </b>
                  <p>
                    {a.addressLine}, {a.ward}, {a.district}, {a.province}
                  </p>
                  {a.isDefault && <span>Mặc định</span>}
                  <div className="bk-tabs">
                    <button onClick={() => setEdit({ ...a })}>Sửa</button>
                    <button
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          await deleteAddress(a.id)
                          setAddresses(await getAddresses())
                          setMessage('Đã xóa địa chỉ.')
                        })
                      }
                    >
                      Xóa
                    </button>
                  </div>
                </div>
              ))}
              {edit && (
                <form className="bk-panel bk-form" onSubmit={addressSubmit}>
                  {(
                    [
                      ['receiverName', 'Họ tên người nhận', 150],
                      ['phone', 'Số điện thoại', 20],
                      ['province', 'Tỉnh/Thành phố', 100],
                      ['district', 'Quận/Huyện', 100],
                      ['ward', 'Phường/Xã', 100],
                      ['addressLine', 'Địa chỉ cụ thể', 255],
                    ] as const
                  ).map(([k, label, max]) => (
                    <label key={k}>
                      {label}
                      <input
                        required
                        maxLength={max}
                        value={edit[k]}
                        onChange={(e) =>
                          setEdit({ ...edit, [k]: e.target.value })
                        }
                      />
                    </label>
                  ))}
                  <label>
                    <input
                      type="checkbox"
                      checked={edit.isDefault}
                      onChange={(e) =>
                        setEdit({ ...edit, isDefault: e.target.checked })
                      }
                    />{' '}
                    Địa chỉ mặc định
                  </label>
                  <div className="bk-profile-actions">
                    <button className="bk-primary" disabled={busy}>
                      Lưu địa chỉ
                    </button>
                    <button
                      className="bk-outline"
                      type="button"
                      onClick={() => setEdit(null)}
                    >
                      Hủy
                    </button>
                  </div>
                </form>
              )}
            </>
          ) : (
            <div className="bk-profile-card">
              <h1>Thông tin cá nhân</h1>
              <p>Quản lý thông tin và địa chỉ giao hàng của bạn.</p>
              <form className="bk-form" onSubmit={profileSubmit}>
                <label>
                  Họ và tên
                  <input
                    required
                    maxLength={150}
                    readOnly={!editing}
                    value={profile.fullName}
                    onChange={(e) =>
                      setProfile({ ...profile, fullName: e.target.value })
                    }
                  />
                </label>
                <label>
                  Email
                  <input value={profile.email} readOnly />
                </label>
                <label>
                  Số điện thoại
                  <input
                    type="tel"
                    maxLength={20}
                    readOnly={!editing}
                    value={profile.phoneNumber || ''}
                    onChange={(e) =>
                      setProfile({ ...profile, phoneNumber: e.target.value })
                    }
                  />
                </label>
                <label>
                  Địa chỉ giao hàng
                  <input
                    readOnly
                    value={
                      addresses.find((a) => a.isDefault)?.addressLine ||
                      'Chưa có địa chỉ mặc định'
                    }
                  />
                </label>
                {editing ? (
                  <div className="bk-profile-actions">
                    <button className="bk-primary" disabled={busy}>
                      Lưu thay đổi
                    </button>
                    <button
                      className="bk-outline"
                      type="button"
                      onClick={() =>
                        void run(async () => {
                          setProfile(await getProfile())
                          setEditing(false)
                        })
                      }
                    >
                      Hủy
                    </button>
                  </div>
                ) : (
                  <button
                    className="bk-primary"
                    type="button"
                    onClick={() => setEditing(true)}
                  >
                    Chỉnh sửa thông tin
                  </button>
                )}
              </form>
              <div className="bk-profile-links">
                <a href="#/addresses">Quản lý địa chỉ giao hàng</a>
                <button onClick={() => setPasswordOpen(!passwordOpen)}>
                  Đổi mật khẩu
                </button>
              </div>
              {passwordOpen && (
                <form className="bk-panel bk-form" onSubmit={passwordSubmit}>
                  <h3>Đổi mật khẩu</h3>
                  <label>
                    Mật khẩu hiện tại
                    <input
                      required
                      type="password"
                      autoComplete="current-password"
                      value={pw.currentPassword}
                      onChange={(e) =>
                        setPw({ ...pw, currentPassword: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Mật khẩu mới
                    <input
                      required
                      minLength={8}
                      type="password"
                      autoComplete="new-password"
                      value={pw.newPassword}
                      onChange={(e) =>
                        setPw({ ...pw, newPassword: e.target.value })
                      }
                    />
                  </label>
                  <button disabled={busy} className="bk-outline">
                    Đổi mật khẩu
                  </button>
                </form>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
