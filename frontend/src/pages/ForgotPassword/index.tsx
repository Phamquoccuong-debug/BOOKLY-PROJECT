import { useEffect, useState, type FormEvent } from 'react'
import { AuthBookShowcase } from '../../components/auth/AuthBookShowcase'
import { PasswordInput } from '../../components/ui/PasswordInput'
import {
  requestPasswordResetOtp,
  resetPasswordWithOtp,
} from '../../services/authService'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_LENGTH = 8

interface ResetErrors {
  email?: string
  otpCode?: string
  newPassword?: string
  confirmPassword?: string
}

export function ForgotPasswordPage() {
  const [step, setStep] = useState<'email' | 'reset' | 'done'>('email')
  const [email, setEmail] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState<ResetErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const [banner, setBanner] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  async function handleSendOtp(e: FormEvent) {
    e.preventDefault()
    setBanner(null)

    if (!email.trim()) {
      setErrors({ email: 'Vui lòng nhập địa chỉ email tài khoản.' })
      return
    }
    if (!EMAIL_RE.test(email.trim())) {
      setErrors({ email: 'Địa chỉ email không đúng định dạng.' })
      return
    }

    setErrors({})
    setSubmitting(true)
    try {
      const res = await requestPasswordResetOtp(email.trim())
      if (res.status === 'success') {
        setStep('reset')
        setCooldown(res.cooldownSeconds ?? 60)
        setBanner({ type: 'success', text: res.message })
      } else if (res.status === 'cooldown') {
        setStep('reset')
        setCooldown(res.retryAfterSeconds ?? 60)
        setBanner({ type: 'success', text: res.message })
      } else {
        setBanner({ type: 'error', text: res.message })
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResend() {
    if (cooldown > 0 || resending || submitting) return
    setResending(true)
    setBanner(null)
    try {
      const res = await requestPasswordResetOtp(email.trim())
      if (res.status === 'success') {
        setCooldown(res.cooldownSeconds ?? 60)
        setBanner({ type: 'success', text: res.message })
      } else if (res.status === 'cooldown') {
        setCooldown(res.retryAfterSeconds ?? 60)
        setBanner({ type: 'success', text: res.message })
      } else {
        setBanner({ type: 'error', text: res.message })
      }
    } finally {
      setResending(false)
    }
  }

  async function handleResetSubmit(e: FormEvent) {
    e.preventDefault()
    setBanner(null)

    const nextErrors: ResetErrors = {}
    if (!/^\d{6}$/.test(otpCode.trim())) {
      nextErrors.otpCode = 'Vui lòng nhập đúng mã OTP gồm 6 chữ số.'
    }
    if (!newPassword) {
      nextErrors.newPassword = 'Vui lòng nhập mật khẩu mới.'
    } else if (newPassword.length < MIN_PASSWORD_LENGTH) {
      nextErrors.newPassword = `Mật khẩu mới cần tối thiểu ${MIN_PASSWORD_LENGTH} ký tự.`
    } else if (!/(?=.*[a-z])(?=.*\d)/.test(newPassword)) {
      nextErrors.newPassword =
        'Mật khẩu mới phải gồm ít nhất 1 chữ thường và 1 chữ số.'
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Vui lòng xác nhận mật khẩu mới.'
    } else if (newPassword && confirmPassword !== newPassword) {
      nextErrors.confirmPassword = 'Mật khẩu xác nhận không khớp.'
    }

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      const res = await resetPasswordWithOtp({
        email: email.trim(),
        otpCode: otpCode.trim(),
        newPassword,
        confirmPassword,
      })

      if (res.status === 'success') {
        setStep('done')
        setNewPassword('')
        setConfirmPassword('')
        setOtpCode('')
        setBanner({ type: 'success', text: res.message })
      } else if (res.status === 'invalid_otp') {
        setErrors({ otpCode: res.message })
      } else {
        setBanner({ type: 'error', text: res.message })
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="flex-1 w-full min-h-screen bg-[#FAF7F2] text-[#1E1E1E] grid grid-cols-1 lg:grid-cols-12">
      <div className="lg:col-span-6 bg-white lg:border-r border-[#E8E1D8] px-6 sm:px-12 lg:px-16 xl:px-24 py-8 sm:py-10 flex flex-col justify-between">
        <header className="flex items-center justify-between pb-6 border-b border-[#E8E1D8]">
          <a
            href="#/"
            aria-label="Trang chủ BooKory"
            className="inline-flex items-center"
          >
            <img
              src="/figma/7908822ae946fb87.svg"
              alt="BooKory"
              className="h-10 w-auto object-contain"
            />
          </a>

          <a
            href="#/login"
            className="text-xs font-semibold text-[#666666] hover:text-[#F65D4E] transition-colors"
          >
            &larr; Quay lại đăng nhập
          </a>
        </header>

        <div className="my-auto py-8 w-full max-w-sm mx-auto space-y-6">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#F65D4E]">
              {step === 'reset'
                ? 'Bước 2 / 2 • Đặt mật khẩu mới'
                : step === 'done'
                  ? 'Hoàn tất khôi phục'
                  : 'Bước 1 / 2 • Khôi phục tài khoản'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1E1E1E] tracking-tight">
              {step === 'done' ? 'Đặt lại mật khẩu thành công' : 'Quên mật khẩu'}
            </h1>
            <p className="text-sm text-[#666666] leading-relaxed">
              {step === 'reset'
                ? `Nhập mã OTP 6 chữ số đã gửi tới ${email.trim()} cùng mật khẩu mới của bạn.`
                : step === 'done'
                  ? 'Mật khẩu của bạn đã được cập nhật và các phiên đăng nhập cũ đã được đăng xuất an toàn.'
                  : 'Nhập email đã đăng ký tại BooKory để nhận mã xác thực 6 chữ số.'}
            </p>
          </div>

          {banner && (
            <div
              role="status"
              aria-live="polite"
              className={`px-4 py-3 rounded-xl border text-xs sm:text-sm ${
                banner.type === 'success'
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                  : 'bg-[#FFF0ED] border-[#F65D4E]/40 text-[#B83A2E]'
              }`}
            >
              {banner.text}
            </div>
          )}

          {step === 'done' ? (
            <a
              href="#/login"
              className="block w-full text-center py-3 px-6 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] text-white text-sm font-semibold transition-colors"
            >
              Đăng nhập ngay &rarr;
            </a>
          ) : step === 'reset' ? (
            <form onSubmit={handleResetSubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="reset-otp"
                  className="block text-xs font-semibold text-[#1E1E1E]"
                >
                  Mã xác thực OTP (6 chữ số)
                </label>
                <input
                  id="reset-otp"
                  name="otpCode"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => {
                    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 6)
                    setOtpCode(digitsOnly)
                    if (errors.otpCode)
                      setErrors((prev) => ({ ...prev, otpCode: undefined }))
                  }}
                  placeholder="000000"
                  aria-invalid={errors.otpCode ? 'true' : 'false'}
                  className={`w-full px-4 py-3 rounded-xl border text-center font-mono text-2xl font-bold tracking-[0.45em] text-[#1E1E1E] bg-[#FAF7F2] focus:outline-hidden focus:bg-white transition-colors ${
                    errors.otpCode
                      ? 'border-[#B83A2E] focus:border-[#B83A2E]'
                      : 'border-[#E8E1D8] focus:border-[#F65D4E]'
                  }`}
                />
                {errors.otpCode && (
                  <p role="alert" className="text-xs text-[#B83A2E]">
                    {errors.otpCode}
                  </p>
                )}
              </div>

              <PasswordInput
                id="reset-new-password"
                label="Mật khẩu mới"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value)
                  if (errors.newPassword)
                    setErrors((prev) => ({ ...prev, newPassword: undefined }))
                }}
                placeholder={`Tối thiểu ${MIN_PASSWORD_LENGTH} ký tự (gồm chữ và số)`}
                error={errors.newPassword}
              />

              <PasswordInput
                id="reset-confirm-password"
                label="Xác nhận mật khẩu mới"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value)
                  if (errors.confirmPassword)
                    setErrors((prev) => ({
                      ...prev,
                      confirmPassword: undefined,
                    }))
                }}
                placeholder="Nhập lại mật khẩu mới"
                error={errors.confirmPassword}
              />

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-6 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] disabled:opacity-55 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {submitting ? 'Đang cập nhật...' : 'Đặt lại mật khẩu'}
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep('email')
                    setBanner(null)
                    setErrors({})
                  }}
                  className="text-[#666666] hover:text-[#1E1E1E] font-medium cursor-pointer"
                >
                  &larr; Đổi email khác
                </button>

                <button
                  type="button"
                  disabled={cooldown > 0 || resending}
                  onClick={() => void handleResend()}
                  className="font-semibold text-[#F65D4E] hover:text-[#B83A2E] disabled:opacity-45 cursor-pointer"
                >
                  {resending
                    ? 'Đang gửi...'
                    : cooldown > 0
                      ? `Gửi lại sau ${cooldown}s`
                      : 'Gửi lại mã'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSendOtp} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="forgot-email"
                  className="block text-xs font-semibold text-[#1E1E1E]"
                >
                  Địa chỉ email đã đăng ký
                </label>
                <input
                  id="forgot-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (errors.email)
                      setErrors((prev) => ({ ...prev, email: undefined }))
                  }}
                  placeholder="ban@example.com"
                  aria-invalid={errors.email ? 'true' : 'false'}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-[#1E1E1E] bg-[#FAF7F2] placeholder:text-[#8C847A] focus:outline-hidden focus:bg-white transition-colors ${
                    errors.email
                      ? 'border-[#B83A2E] focus:border-[#B83A2E]'
                      : 'border-[#E8E1D8] focus:border-[#F65D4E]'
                  }`}
                />
                {errors.email && (
                  <p role="alert" className="text-xs text-[#B83A2E]">
                    {errors.email}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-6 rounded-xl bg-[#F65D4E] hover:bg-[#DF4B3E] disabled:opacity-55 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {submitting ? 'Đang gửi mã OTP...' : 'Gửi mã xác thực OTP'}
              </button>
            </form>
          )}
        </div>

        <div className="pt-6 border-t border-[#E8E1D8] text-center text-xs text-[#666666]">
          <span>Nhớ lại mật khẩu? </span>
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
