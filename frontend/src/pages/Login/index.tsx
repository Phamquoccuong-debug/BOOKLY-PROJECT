import { useState, useEffect, type FormEvent } from 'react'
import { login } from '../../services/authService'
import { useAuth } from '../../context/useAuth'
import { PasswordInput } from '../../components/ui/PasswordInput'
import { AuthBookShowcase } from '../../components/auth/AuthBookShowcase'
import type { AuthResult } from '../../types/auth'

// ─── Validation helpers ───────────────────────────────────────────────────────

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface LoginErrors {
  email?: string
  password?: string
}

function validate(email: string, password: string): LoginErrors {
  const errors: LoginErrors = {}
  if (!email.trim()) {
    errors.email = 'Vui lòng nhập email. • Email is required.'
  } else if (!EMAIL_RE.test(email.trim())) {
    errors.email = 'Địa chỉ email không hợp lệ. • Invalid email address.'
  }
  if (!password) {
    errors.password = 'Vui lòng nhập mật khẩu. • Password is required.'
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

// ─── Component ────────────────────────────────────────────────────────────────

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
      }, 1200)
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
        // Fetch full verified user profile via /me before declaring authenticated state
        const verifiedUser = await refreshUser()
        if (!verifiedUser) {
          setApiResult({
            status: 'server_error',
            message:
              'Đăng nhập thành công nhưng không thể xác thực thông tin tài khoản qua phiên làm việc. Vui lòng thử lại. • Login succeeded but failed to verify profile session.',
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
    <main className="flex-1 w-full bg-[#FFF8EF] py-8 sm:py-12 lg:py-16 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="w-full max-w-5xl mx-auto">
        {/* Split-screen container */}
        <div className="bg-white rounded-3xl sm:rounded-4xl border border-[#E8DFC9] shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-2">
          {/* ── LEFT COLUMN: Form ────────────────────────────────────────── */}
          <div className="p-7 sm:p-10 lg:p-12 xl:p-14 flex flex-col justify-between space-y-8 bg-white">
            {/* Top: BOOKLY Logo */}
            <div className="flex items-center justify-between">
              <a
                href="#/discover"
                className="flex items-center gap-2.5 group focus:outline-hidden focus:ring-2 focus:ring-[#3457E5]/40 rounded-lg p-1 transition-transform"
                aria-label="Trang chủ BOOKLY"
              >
                <div className="w-8 h-8 rounded-lg border-2 border-[#3457E5] bg-white flex items-center justify-center text-[#3457E5] shadow-xs group-hover:-rotate-3 transition-transform duration-200">
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#3457E5"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" />
                    <path d="M6 2v20" />
                    <path d="M12 2v7l2.5-2 2.5 2V2" fill="#F4775B" stroke="#F4775B" strokeWidth="1.2" />
                  </svg>
                </div>
                <div className="flex items-baseline tracking-tight">
                  <span className="text-xl font-black text-[#3457E5] tracking-tighter">
                    BOOKLY
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#F4775B] ml-1 mb-1" aria-hidden="true" />
                </div>
              </a>

              <a
                href="#/books"
                className="text-xs font-semibold text-[#25272B]/60 hover:text-[#3457E5] transition-colors"
              >
                Browse Books →
              </a>
            </div>

            {/* Middle: Header & Form */}
            <div className="space-y-6">
              <div className="space-y-2">
                <h1
                  className="text-3xl sm:text-4xl font-black text-[#25272B] tracking-tight leading-tight"
                  style={{ fontFamily: "'DM Serif Display', Georgia, serif" }}
                >
                  Welcome Back
                </h1>
                <p className="text-sm sm:text-base text-[#25272B]/65 font-medium leading-relaxed">
                  Sign in to continue your reading journey.
                </p>
              </div>

              {/* API notice */}
              {apiResult && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`flex flex-col gap-2 px-4 py-3.5 rounded-xl border text-sm font-medium ${
                    apiResult.status === 'success'
                      ? 'bg-[#B9DDCC]/25 border-[#B9DDCC] text-[#1E4D38]'
                      : apiResult.status === 'account_locked'
                        ? 'bg-[#F5D66B]/25 border-[#F5D66B] text-[#5A4200]'
                        : apiResult.status === 'not_connected'
                          ? 'bg-[#F5D66B]/20 border-[#F5D66B] text-[#5A4200]'
                          : 'bg-[#F4775B]/10 border-[#F4775B]/40 text-[#C0421F]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 text-base leading-none" aria-hidden="true">
                      {apiResult.status === 'success'
                        ? '✓'
                        : apiResult.status === 'account_locked'
                          ? '🔒'
                          : apiResult.status === 'not_connected'
                            ? '⚠️'
                            : '✕'}
                    </span>
                    <div className="flex-1 space-y-1.5">
                      <p className="text-xs sm:text-sm font-semibold">{apiResult.message}</p>
                      {redirecting && (
                        <p className="text-xs opacity-80 flex items-center gap-1.5 font-medium">
                          <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                            <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                            <path d="M12 2a10 10 0 0 1 10 10" />
                          </svg>
                          <span>Đang chuyển hướng về trang chủ... • Redirecting to home...</span>
                        </p>
                      )}
                      {apiResult.errors && apiResult.errors.length > 0 && (
                        <ul className="list-disc list-inside text-xs space-y-0.5 opacity-90 pl-1">
                          {apiResult.errors.map((err, idx) => (
                            <li key={idx}>{err}</li>
                          ))}
                        </ul>
                      )}
                      {apiResult.status === 'success' && (
                        <div className="pt-1.5">
                          <a
                            href="#/discover"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3457E5] text-white text-xs font-bold hover:bg-[#2844BC] shadow-xs transition-colors"
                          >
                            <span>Khám phá sách ngay • Browse books now</span>
                            <span>→</span>
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {/* Email */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="login-email"
                    className="block text-sm font-semibold text-[#25272B]"
                  >
                    Email address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    disabled={submitting || redirecting}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }))
                    }}
                    placeholder="name@example.com"
                    aria-invalid={errors.email ? 'true' : 'false'}
                    aria-describedby={errors.email ? 'login-email-error' : undefined}
                    className={`w-full px-4 py-3 rounded-xl border text-sm text-[#25272B] bg-white placeholder:text-[#25272B]/40 focus:outline-none focus:ring-2 transition-all disabled:opacity-60 disabled:cursor-not-allowed ${
                      errors.email
                        ? 'border-[#F4775B] focus:ring-[#F4775B]/25 focus:border-[#F4775B]'
                        : 'border-[#E8DFC9] focus:ring-[#3457E5]/20 focus:border-[#3457E5]'
                    }`}
                  />
                  {errors.email && (
                    <p
                      id="login-email-error"
                      role="alert"
                      className="text-xs text-[#F4775B] font-medium flex items-center gap-1"
                    >
                      <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="8" x2="12" y2="12" />
                        <line x1="12" y1="16" x2="12.01" y2="16" />
                      </svg>
                      {errors.email}
                    </p>
                  )}
                </div>

                {/* Password */}
                <PasswordInput
                  id="login-password"
                  label="Password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }))
                  }}
                  placeholder="••••••••"
                  error={errors.password}
                />

                {/* Remember Me */}
                <div className="flex items-center justify-between text-sm pt-0.5">
                  <label htmlFor="login-remember" className="flex items-center gap-2 cursor-pointer select-none text-[#25272B]/80 font-medium hover:text-[#25272B]">
                    <input
                      id="login-remember"
                      type="checkbox"
                      disabled={submitting || redirecting}
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded-md border-[#E8DFC9] text-[#3457E5] focus:ring-[#3457E5]/30 focus:ring-offset-0 cursor-pointer accent-[#3457E5]"
                    />
                    <span>Remember me • Ghi nhớ đăng nhập</span>
                  </label>
                </div>

                {/* Submit button */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submitting || redirecting}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm sm:text-base font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                          <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                          <path d="M12 2a10 10 0 0 1 10 10" />
                        </svg>
                        <span>Signing in...</span>
                      </>
                    ) : redirecting ? (
                      <span>Redirecting...</span>
                    ) : (
                      <span>Sign in</span>
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* Bottom: Link to Register */}
            <div className="pt-6 border-t border-[#E8DFC9] text-center text-sm text-[#25272B]/65">
              <span>Don't have an account? </span>
              <a
                href="#/register"
                className="font-bold text-[#3457E5] hover:underline underline-offset-2 transition-colors ml-1"
              >
                Create account
              </a>
            </div>
          </div>

          {/* ── RIGHT COLUMN: Book Cover Collage ── */}
          <div className="hidden lg:block relative bg-[#25272B]">
            <AuthBookShowcase />
          </div>
        </div>
      </div>
    </main>
  )
}
