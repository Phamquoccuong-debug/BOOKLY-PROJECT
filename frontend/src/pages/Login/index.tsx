import { useState, useEffect, type FormEvent } from 'react'
import { login } from '../../services/authService'
import { useAuth } from '../../context/useAuth'
import { PasswordInput } from '../../components/ui/PasswordInput'
import { AuthBookShowcase } from '../../components/auth/AuthBookShowcase'
import type { AuthResult } from '../../types/auth'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface LoginErrors {
  email?: string
  password?: string
}

function validate(email: string, password: string): LoginErrors {
  const errors: LoginErrors = {}
  if (!email.trim()) {
    errors.email = 'Vui lòng nhập địa chỉ email.'
  } else if (!EMAIL_RE.test(email.trim())) {
    errors.email = 'Địa chỉ email không đúng định dạng.'
  }
  if (!password) {
    errors.password = 'Vui lòng nhập mật khẩu.'
  }
  return errors
}

function getSafeRedirectHash(): string {
  const hash = window.location.hash
  const queryIndex = hash.indexOf('?')
  if (queryIndex === -1) return '#/discover'

  const rawRedirect = new URLSearchParams(hash.slice(queryIndex + 1)).get('redirect')?.trim()
  if (!rawRedirect) return '#/discover'

  if (!/^#\/[a-zA-Z0-9\-_/?=&%]*$/.test(rawRedirect) || rawRedirect.startsWith('#//')) {
    return '#/discover'
  }

  const normalizedPath = rawRedirect.split('?')[0].toLowerCase()
  if (normalizedPath === '#/login' || normalizedPath === '#/register') {
    return '#/discover'
  }

  return rawRedirect
}

export function LoginPage() {
  const { refreshUser } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [errors, setErrors] = useState<LoginErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [redirecting, setRedirecting] = useState(false)
  const [apiResult, setApiResult] = useState<AuthResult | null>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    if (redirecting) {
      timer = setTimeout(() => {
        window.location.hash = getSafeRedirectHash()
      }, 1000)
    }
    return () => {
      if (timer) clearTimeout(timer)
    }
  }, [redirecting])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setApiResult(null)

    const validationErrors = validate(email, password)
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    setSubmitting(true)
    try {
      const result = await login({
        email: email.trim(),
        password,
        rememberMe,
      })

      if (result.status === 'success') {
        const verifiedUser = await refreshUser()
        if (!verifiedUser) {
          setApiResult({
            status: 'server_error',
            message:
              'Đăng nhập thành công nhưng không thể xác thực phiên tài khoản. Vui lòng thử lại.',
          })
          return
        }

        setApiResult(result)
        setPassword('')
        setErrors({})
        setRedirecting(true)
      } else {
        setApiResult(result)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="flex-1 w-full min-h-screen bg-[#FAF9F6] text-[#1A1A1A] grid grid-cols-1 lg:grid-cols-12">
      {/* Left column: Serene minimalist form */}
      <div className="lg:col-span-6 bg-white lg:border-r border-[#E5E2DC] px-6 sm:px-12 lg:px-16 xl:px-24 py-8 sm:py-10 flex flex-col justify-between">
        {/* Top bar */}
        <header className="flex items-center justify-between pb-6 border-b border-[#ECE9E2]">
          <a
            href="#/discover"
            className="font-serif text-lg sm:text-xl tracking-[0.22em] font-semibold text-[#1A1A1A] hover:text-[#1F4E3D] transition-colors"
            aria-label="Trang chủ BOOKLY"
          >
            BOOKLY
          </a>

          <a
            href="#/books"
            className="text-xs font-medium text-[#6B6860] hover:text-[#1A1A1A] border-b border-transparent hover:border-[#1A1A1A] pb-0.5 transition-colors"
          >
            Về kệ sách &rarr;
          </a>
        </header>

        {/* Center form container */}
        <div className="my-auto py-10 w-full max-w-sm mx-auto space-y-7">
          <div className="space-y-2">
            <p className="text-[11px] font-mono tracking-[0.18em] uppercase text-[#6B6860]">
              Tài khoản thành viên
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#1A1A1A] tracking-tight">
              Đăng nhập
            </h1>
            <p className="text-sm text-[#5C5952] leading-relaxed">
              Tiếp tục quản lý giỏ hàng và đơn sách của bạn.
            </p>
          </div>

          {apiResult && (
            <div
              role="status"
              aria-live="polite"
              className={`px-4 py-3.5 border text-xs sm:text-sm space-y-2 ${
                apiResult.status === 'success'
                  ? 'bg-[#EEF5F1] border-[#1F4E3D]/35 text-[#1F4E3D]'
                  : apiResult.status === 'account_locked' || apiResult.status === 'not_connected'
                    ? 'bg-[#FAF6EC] border-[#B88B2E]/45 text-[#6E510F]'
                    : 'bg-[#FDF4F3] border-[#B9382C]/40 text-[#9B291E]'
              }`}
            >
              <p className="font-medium leading-relaxed">{apiResult.message}</p>
              {redirecting && (
                <p className="text-xs opacity-80">Đang chuyển hướng về cửa hàng...</p>
              )}
              {apiResult.errors && apiResult.errors.length > 0 && (
                <ul className="list-disc list-inside text-xs space-y-0.5 opacity-90">
                  {apiResult.errors.map((err, idx) => (
                    <li key={idx}>{err}</li>
                  ))}
                </ul>
              )}
              {apiResult.status === 'success' && (
                <div className="pt-1">
                  <a
                    href="#/discover"
                    className="inline-block text-xs font-semibold underline underline-offset-4"
                  >
                    Vào trang chủ ngay &rarr;
                  </a>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="space-y-1.5">
              <label
                htmlFor="login-email"
                className="block text-xs font-medium tracking-wide text-[#1A1A1A]"
              >
                Địa chỉ email
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                disabled={submitting || redirecting}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }))
                }}
                placeholder="ban@example.com"
                aria-invalid={errors.email ? 'true' : 'false'}
                aria-describedby={errors.email ? 'login-email-error' : undefined}
                className={`w-full px-3.5 py-3 rounded-none border text-sm text-[#1A1A1A] bg-[#FAF9F6] placeholder:text-[#8C8880] focus:outline-hidden focus:bg-white transition-colors disabled:opacity-55 disabled:cursor-not-allowed ${
                  errors.email
                    ? 'border-[#B9382C] focus:border-[#B9382C]'
                    : 'border-[#D8D4CC] focus:border-[#1F4E3D]'
                }`}
              />
              {errors.email && (
                <p id="login-email-error" role="alert" className="text-xs text-[#B9382C]">
                  {errors.email}
                </p>
              )}
            </div>

            <PasswordInput
              id="login-password"
              label="Mật khẩu"
              disabled={submitting || redirecting}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }))
              }}
              placeholder="Nhập mật khẩu"
              error={errors.password}
            />

            <div className="flex items-center justify-between pt-0.5">
              <label
                htmlFor="login-remember"
                className="inline-flex items-center gap-2.5 text-xs text-[#4B4944] cursor-pointer select-none"
              >
                <input
                  id="login-remember"
                  name="rememberMe"
                  type="checkbox"
                  disabled={submitting || redirecting}
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-3.5 h-3.5 rounded-none border-[#C8C4BC] accent-[#1F4E3D] cursor-pointer"
                />
                <span>Ghi nhớ đăng nhập</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting || redirecting}
              className="w-full py-3.5 px-6 rounded-none bg-[#1F4E3D] hover:bg-[#163A2D] disabled:opacity-55 disabled:cursor-not-allowed text-[#FAF9F6] text-xs font-semibold tracking-[0.14em] uppercase transition-colors cursor-pointer"
            >
              {submitting
                ? 'Đang đăng nhập...'
                : redirecting
                  ? 'Đang chuyển hướng...'
                  : 'Đăng nhập'}
            </button>
          </form>
        </div>

        {/* Footer link */}
        <div className="pt-6 border-t border-[#ECE9E2] text-center text-xs text-[#6B6860]">
          <span>Chưa có tài khoản? </span>
          <a
            href="#/register"
            className="font-semibold text-[#1F4E3D] border-b border-[#1F4E3D]/40 hover:border-[#1F4E3D] pb-0.5 ml-1 transition-colors"
          >
            Tạo tài khoản mới
          </a>
        </div>
      </div>

      {/* Right column: Calm Japanese paper editorial panel */}
      <div className="hidden lg:block lg:col-span-6">
        <AuthBookShowcase />
      </div>
    </main>
  )
}
