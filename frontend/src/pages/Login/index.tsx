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

function getSafeRedirectHash(fallbackHash: string): string {
  const hash = window.location.hash
  const queryIndex = hash.indexOf('?')
  if (queryIndex === -1) return fallbackHash

  const rawRedirect = new URLSearchParams(hash.slice(queryIndex + 1))
    .get('redirect')
    ?.trim()
  if (!rawRedirect) return fallbackHash

  if (
    !/^#\/[a-zA-Z0-9\-_/?=&%]*$/.test(rawRedirect) ||
    rawRedirect.startsWith('#//')
  ) {
    return fallbackHash
  }

  const normalizedPath = rawRedirect.split('?')[0].toLowerCase()
  if (normalizedPath === '#/login' || normalizedPath === '#/register') {
    return fallbackHash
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
  const [redirectTarget, setRedirectTarget] = useState<string | null>(null)
  const [apiResult, setApiResult] = useState<AuthResult | null>(null)

  const redirecting = redirectTarget !== null

  useEffect(() => {
    if (!redirectTarget) return
    const timer = setTimeout(() => {
      window.location.assign(redirectTarget)
    }, 800)
    return () => clearTimeout(timer)
  }, [redirectTarget])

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

        const isStaffOrAdmin =
          verifiedUser.role === 'Admin' || verifiedUser.role === 'Staff'
        const defaultDestination = isStaffOrAdmin ? '#/admin/dashboard' : '#/'

        setApiResult(result)
        setPassword('')
        setErrors({})
        setRedirectTarget(getSafeRedirectHash(defaultDestination))
      } else {
        setApiResult(result)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="flex-1 w-full min-h-screen bg-[#FAF7F2] text-[#1E1E1E] grid grid-cols-1 lg:grid-cols-12">
      {/* Left column: Bookory-synced form */}
      <div className="lg:col-span-6 bg-white lg:border-r border-[#E8E1D8] px-6 sm:px-12 lg:px-16 xl:px-24 py-8 sm:py-10 flex flex-col justify-between">
        <header className="flex items-center justify-between pb-6 border-b border-[#E8E1D8]">
          <a href="#/" aria-label="Trang chủ BooKory" className="inline-flex items-center">
            <img
              src="/figma/7908822ae946fb87.svg"
              alt="BooKory"
              className="h-10 w-auto object-contain"
            />
          </a>

          <a
            href="#/books"
            className="text-xs font-semibold text-[#666666] hover:text-[#F65D4E] transition-colors"
          >
            Về kệ sách &rarr;
          </a>
        </header>

        <div className="my-auto py-10 w-full max-w-sm mx-auto space-y-6">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#F65D4E]">
              Tài khoản thành viên
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1E1E1E] tracking-tight">
              Đăng nhập
            </h1>
            <p className="text-sm text-[#666666] leading-relaxed">
              Tiếp tục quản lý giỏ hàng, sách yêu thích và đơn hàng của bạn.
            </p>
          </div>

          {apiResult && (
            <div
              role="status"
              aria-live="polite"
              className={`px-4 py-3.5 rounded-xl border text-xs sm:text-sm space-y-2 ${
                apiResult.status === 'success'
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                  : apiResult.status === 'account_locked' ||
                      apiResult.status === 'not_connected'
                    ? 'bg-[#FEFCE8] border-[#FDE047] text-[#854D0E]'
                    : 'bg-[#FFF0ED] border-[#F65D4E]/40 text-[#B83A2E]'
              }`}
            >
              <p className="font-medium leading-relaxed">{apiResult.message}</p>
              {redirecting && (
                <p className="text-xs opacity-85">Đang chuyển hướng...</p>
              )}
              {apiResult.errors && apiResult.errors.length > 0 && (
                <ul className="list-disc list-inside text-xs space-y-0.5 opacity-90">
                  {apiResult.errors.map((err, idx) => (
                    <li key={idx}>{err}</li>
                  ))}
                </ul>
              )}
              {apiResult.status === 'success' && redirectTarget && (
                <div className="pt-1">
                  <a
                    href={redirectTarget}
                    className="inline-block text-xs font-semibold underline underline-offset-4"
                  >
                    Tiếp tục ngay &rarr;
                  </a>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-[#1E1E1E]"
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
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-[#1E1E1E] bg-[#FAF7F2] placeholder:text-[#8C847A] focus:outline-hidden focus:bg-white transition-colors disabled:opacity-55 disabled:cursor-not-allowed ${
                  errors.email
                    ? 'border-[#B83A2E] focus:border-[#B83A2E]'
                    : 'border-[#E8E1D8] focus:border-[#F65D4E]'
                }`}
              />
              {errors.email && (
                <p id="login-email-error" role="alert" className="text-xs text-[#B83A2E]">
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
                className="inline-flex items-center gap-2 text-xs text-[#4B5563] cursor-pointer select-none"
              >
                <input
                  id="login-remember"
                  name="rememberMe"
                  type="checkbox"
                  disabled={submitting || redirecting}
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-[#E8E1D8] accent-[#F65D4E] cursor-pointer"
                />
                <span>Ghi nhớ đăng nhập</span>
              </label>

              <a
                href="#/forgot-password"
                className="text-xs font-semibold text-[#F65D4E] hover:text-[#B83A2E] hover:underline transition-colors"
              >
                Quên mật khẩu?
              </a>
            </div>

            <button
              type="submit"
              disabled={submitting || redirecting}
              className="w-full py-3 px-6 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] disabled:opacity-55 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {submitting
                ? 'Đang đăng nhập...'
                : redirecting
                  ? 'Đang chuyển hướng...'
                  : 'Đăng nhập'}
            </button>
          </form>
        </div>

        <div className="pt-6 border-t border-[#E8E1D8] text-center text-xs text-[#666666]">
          <span>Chưa có tài khoản? </span>
          <a
            href="#/register"
            className="font-semibold text-[#F65D4E] hover:text-[#B83A2E] hover:underline ml-1 transition-colors"
          >
            Tạo tài khoản mới
          </a>
        </div>
      </div>

      {/* Right column: Bookory warm cream editorial showcase */}
      <div className="hidden lg:block lg:col-span-6">
        <AuthBookShowcase />
      </div>
    </main>
  )
}
