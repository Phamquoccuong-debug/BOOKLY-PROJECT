import { useState, type FormEvent } from 'react'
import { register } from '../../services/authService'
import { PasswordInput } from '../../components/ui/PasswordInput'
import { AuthBookShowcase } from '../../components/auth/AuthBookShowcase'
import type { AuthResult } from '../../types/auth'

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
    errors.fullName = 'Vui lòng nhập họ và tên.'
  } else if (fullName.trim().length < 2) {
    errors.fullName = 'Họ và tên cần tối thiểu 2 ký tự.'
  } else if (fullName.trim().length > 150) {
    errors.fullName = 'Họ và tên không được vượt quá 150 ký tự.'
  }

  if (!email.trim()) {
    errors.email = 'Vui lòng nhập địa chỉ email.'
  } else if (!EMAIL_RE.test(email.trim())) {
    errors.email = 'Địa chỉ email không đúng định dạng.'
  }

  if (!password) {
    errors.password = 'Vui lòng nhập mật khẩu.'
  } else if (password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Mật khẩu cần tối thiểu ${MIN_PASSWORD_LENGTH} ký tự.`
  } else if (!/(?=.*[a-z])(?=.*\d)/.test(password)) {
    errors.password = 'Mật khẩu phải gồm ít nhất 1 chữ thường và 1 chữ số.'
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Vui lòng xác nhận mật khẩu.'
  } else if (password && confirmPassword !== password) {
    errors.confirmPassword = 'Mật khẩu xác nhận không khớp.'
  }

  return errors
}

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
    <main className="flex-1 w-full min-h-screen bg-[#FAF7F2] text-[#1E1E1E] grid grid-cols-1 lg:grid-cols-12">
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

        <div className="my-auto py-8 w-full max-w-sm mx-auto space-y-6">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#F65D4E]">
              Đăng ký mới
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1E1E1E] tracking-tight">
              Tạo tài khoản
            </h1>
            <p className="text-sm text-[#666666] leading-relaxed">
              Đăng ký để lưu giỏ hàng, sách yêu thích và nhận ưu đãi từ BooKory.
            </p>
          </div>

          {apiResult && (
            <div
              role="status"
              aria-live="polite"
              className={`px-4 py-3.5 rounded-xl border text-xs sm:text-sm space-y-2 ${
                apiResult.status === 'success'
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                  : apiResult.status === 'not_connected'
                    ? 'bg-[#FEFCE8] border-[#FDE047] text-[#854D0E]'
                    : 'bg-[#FFF0ED] border-[#F65D4E]/40 text-[#B83A2E]'
              }`}
            >
              <p className="font-medium leading-relaxed">{apiResult.message}</p>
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
                    href="#/login"
                    className="inline-block text-xs font-semibold underline underline-offset-4"
                  >
                    Chuyển tới trang đăng nhập &rarr;
                  </a>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="register-fullname"
                className="block text-xs font-semibold text-[#1E1E1E]"
              >
                Họ và tên
              </label>
              <input
                id="register-fullname"
                name="fullName"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value)
                  if (errors.fullName) clearFieldError('fullName')
                }}
                placeholder="Nguyễn Minh Anh"
                aria-invalid={errors.fullName ? 'true' : 'false'}
                aria-describedby={errors.fullName ? 'register-fullname-error' : undefined}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-[#1E1E1E] bg-[#FAF7F2] placeholder:text-[#8C847A] focus:outline-hidden focus:bg-white transition-colors ${
                  errors.fullName
                    ? 'border-[#B83A2E] focus:border-[#B83A2E]'
                    : 'border-[#E8E1D8] focus:border-[#F65D4E]'
                }`}
              />
              {errors.fullName && (
                <p id="register-fullname-error" role="alert" className="text-xs text-[#B83A2E]">
                  {errors.fullName}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="register-email"
                className="block text-xs font-semibold text-[#1E1E1E]"
              >
                Địa chỉ email
              </label>
              <input
                id="register-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (errors.email) clearFieldError('email')
                }}
                placeholder="ban@example.com"
                aria-invalid={errors.email ? 'true' : 'false'}
                aria-describedby={errors.email ? 'register-email-error' : undefined}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-[#1E1E1E] bg-[#FAF7F2] placeholder:text-[#8C847A] focus:outline-hidden focus:bg-white transition-colors ${
                  errors.email
                    ? 'border-[#B83A2E] focus:border-[#B83A2E]'
                    : 'border-[#E8E1D8] focus:border-[#F65D4E]'
                }`}
              />
              {errors.email && (
                <p id="register-email-error" role="alert" className="text-xs text-[#B83A2E]">
                  {errors.email}
                </p>
              )}
            </div>

            <PasswordInput
              id="register-password"
              label="Mật khẩu"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                if (errors.password) clearFieldError('password')
                if (confirmPassword && errors.confirmPassword) clearFieldError('confirmPassword')
              }}
              placeholder={`Tối thiểu ${MIN_PASSWORD_LENGTH} ký tự (gồm chữ và số)`}
              error={errors.password}
            />

            <PasswordInput
              id="register-confirm-password"
              label="Xác nhận mật khẩu"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value)
                if (errors.confirmPassword) clearFieldError('confirmPassword')
              }}
              placeholder="Nhập lại mật khẩu"
              error={errors.confirmPassword}
            />

            <div className="pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-6 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] disabled:opacity-55 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {submitting ? 'Đang tạo tài khoản...' : 'Tạo tài khoản'}
              </button>
            </div>
          </form>
        </div>

        <div className="pt-6 border-t border-[#E8E1D8] text-center text-xs text-[#666666]">
          <span>Đã có tài khoản? </span>
          <a
            href="#/login"
            className="font-semibold text-[#F65D4E] hover:text-[#B83A2E] hover:underline ml-1 transition-colors"
          >
            Đăng nhập
          </a>
        </div>
      </div>

      <div className="hidden lg:block lg:col-span-6">
        <AuthBookShowcase />
      </div>
    </main>
  )
}
