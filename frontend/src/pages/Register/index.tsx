import { useState, type FormEvent } from 'react'
import { register } from '../../services/authService'
import { PasswordInput } from '../../components/ui/PasswordInput'
import { AuthBookShowcase } from '../../components/auth/AuthBookShowcase'
import type { AuthResult } from '../../types/auth'

// ─── Validation helpers ───────────────────────────────────────────────────────

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_LENGTH = 8

interface RegisterErrors {
  fullName?: string
  email?: string
  password?: string
  confirmPassword?: string
}

function validate(
  fullName: string,
  email: string,
  password: string,
  confirmPassword: string,
): RegisterErrors {
  const errors: RegisterErrors = {}

  if (!fullName.trim()) {
    errors.fullName = 'Full name is required. • Vui lòng nhập họ và tên.'
  } else if (fullName.trim().length < 2) {
    errors.fullName = 'Full name must be at least 2 characters. • Họ và tên tối thiểu 2 ký tự.'
  } else if (fullName.trim().length > 150) {
    errors.fullName = 'Full name must not exceed 150 characters. • Họ và tên tối đa 150 ký tự.'
  }

  if (!email.trim()) {
    errors.email = 'Email address is required. • Vui lòng nhập email.'
  } else if (!EMAIL_RE.test(email.trim())) {
    errors.email = 'Invalid email address. • Địa chỉ email không hợp lệ.'
  }

  if (!password) {
    errors.password = 'Password is required. • Vui lòng nhập mật khẩu.'
  } else if (password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters. • Mật khẩu tối thiểu ${MIN_PASSWORD_LENGTH} ký tự.`
  } else if (!/(?=.*[a-z])(?=.*\d)/.test(password)) {
    errors.password = 'Password must contain at least 1 lowercase letter and 1 number. • Mật khẩu phải chứa ít nhất 1 chữ thường và 1 số.'
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Confirm password is required. • Vui lòng xác nhận mật khẩu.'
  } else if (password && confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match. • Mật khẩu xác nhận không khớp.'
  }

  return errors
}

// ─── Component ────────────────────────────────────────────────────────────────

export function RegisterPage() {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState<RegisterErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [apiResult, setApiResult] = useState<AuthResult | null>(null)

  function clearFieldError(field: keyof RegisterErrors) {
    setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setApiResult(null)

    const validationErrors = validate(fullName, email, password, confirmPassword)
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    setSubmitting(true)
    try {
      const result = await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        confirmPassword,
      })
      setApiResult(result)

      if (result.status === 'success') {
        // Clear sensitive inputs and fields
        setFullName('')
        setEmail('')
        setPassword('')
        setConfirmPassword('')
        setErrors({})
      } else if (result.status === 'email_taken') {
        setErrors((prev) => ({
          ...prev,
          email: result.message,
        }))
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
          {/* ── LEFT COLUMN: Registration Form ─────────────────────────── */}
          <div className="p-7 sm:p-10 lg:p-12 xl:p-14 flex flex-col justify-between space-y-6 sm:space-y-8 bg-white">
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
                  Create an account
                </h1>
                <p className="text-sm sm:text-base text-[#25272B]/65 font-medium leading-relaxed">
                  Join BOOKLY and discover your next favorite book.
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
                      : apiResult.status === 'not_connected'
                        ? 'bg-[#F5D66B]/20 border-[#F5D66B] text-[#5A4200]'
                        : 'bg-[#F4775B]/10 border-[#F4775B]/40 text-[#C0421F]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 text-base leading-none" aria-hidden="true">
                      {apiResult.status === 'success' ? '✓' : apiResult.status === 'not_connected' ? '⚠️' : '✕'}
                    </span>
                    <div className="flex-1 space-y-1.5">
                      <p className="text-xs sm:text-sm font-semibold">{apiResult.message}</p>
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
                            href="#/login"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3457E5] text-white text-xs font-bold hover:bg-[#2844BC] shadow-xs transition-colors"
                          >
                            <span>Đăng nhập ngay • Log in now</span>
                            <span>→</span>
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSubmit} noValidate className="space-y-3.5 sm:space-y-4">
                {/* Full name */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="register-fullname"
                    className="block text-sm font-semibold text-[#25272B]"
                  >
                    Full name
                  </label>
                  <input
                    id="register-fullname"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value)
                      if (errors.fullName) clearFieldError('fullName')
                    }}
                    placeholder="Jane Austen"
                    aria-invalid={errors.fullName ? 'true' : 'false'}
                    aria-describedby={errors.fullName ? 'register-fullname-error' : undefined}
                    className={`w-full px-4 py-2.5 sm:py-3 rounded-xl border text-sm text-[#25272B] bg-white placeholder:text-[#25272B]/40 focus:outline-none focus:ring-2 transition-all ${
                      errors.fullName
                        ? 'border-[#F4775B] focus:ring-[#F4775B]/25 focus:border-[#F4775B]'
                        : 'border-[#E8DFC9] focus:ring-[#3457E5]/20 focus:border-[#3457E5]'
                    }`}
                  />
                  {errors.fullName && (
                    <p id="register-fullname-error" role="alert" className="text-xs text-[#F4775B] font-medium flex items-center gap-1">
                      <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                      </svg>
                      {errors.fullName}
                    </p>
                  )}
                </div>

                {/* Email */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="register-email"
                    className="block text-sm font-semibold text-[#25272B]"
                  >
                    Email address
                  </label>
                  <input
                    id="register-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      if (errors.email) clearFieldError('email')
                    }}
                    placeholder="name@example.com"
                    aria-invalid={errors.email ? 'true' : 'false'}
                    aria-describedby={errors.email ? 'register-email-error' : undefined}
                    className={`w-full px-4 py-2.5 sm:py-3 rounded-xl border text-sm text-[#25272B] bg-white placeholder:text-[#25272B]/40 focus:outline-none focus:ring-2 transition-all ${
                      errors.email
                        ? 'border-[#F4775B] focus:ring-[#F4775B]/25 focus:border-[#F4775B]'
                        : 'border-[#E8DFC9] focus:ring-[#3457E5]/20 focus:border-[#3457E5]'
                    }`}
                  />
                  {errors.email && (
                    <p id="register-email-error" role="alert" className="text-xs text-[#F4775B] font-medium flex items-center gap-1">
                      <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                      </svg>
                      {errors.email}
                    </p>
                  )}
                </div>

                {/* Password */}
                <PasswordInput
                  id="register-password"
                  label="Password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (errors.password) clearFieldError('password')
                    if (confirmPassword && errors.confirmPassword) clearFieldError('confirmPassword')
                  }}
                  placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                  error={errors.password}
                />

                {/* Confirm Password */}
                <PasswordInput
                  id="register-confirm-password"
                  label="Confirm password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value)
                    if (errors.confirmPassword) clearFieldError('confirmPassword')
                  }}
                  placeholder="••••••••"
                  error={errors.confirmPassword}
                />

                {/* Submit button */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm sm:text-base font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                          <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                          <path d="M12 2a10 10 0 0 1 10 10" />
                        </svg>
                        <span>Creating account...</span>
                      </>
                    ) : (
                      <span>Create account</span>
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* Bottom: Link to Login */}
            <div className="pt-6 border-t border-[#E8DFC9] text-center text-sm text-[#25272B]/65">
              <span>Already have an account? </span>
              <a
                href="#/login"
                className="font-bold text-[#3457E5] hover:underline underline-offset-2 transition-colors ml-1"
              >
                Log in
              </a>
            </div>
          </div>

          {/* ── RIGHT COLUMN: Book Cover Collage (Same visual area for consistency) ── */}
          <div className="hidden lg:block relative bg-[#25272B]">
            <AuthBookShowcase />
          </div>
        </div>
      </div>
    </main>
  )
}
