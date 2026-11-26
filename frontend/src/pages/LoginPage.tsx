import { useState, useEffect, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { authApi } from '../api'
import { useAuthStore } from '../store/authStore'
import { Zap, Eye, EyeOff, Mail, Lock, ArrowLeft, RefreshCw, CheckCircle } from 'lucide-react'

// ─── Schemas ──────────────────────────────────────────────────────────────────
const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})
type LoginForm = z.infer<typeof loginSchema>

// ─── OTP Input Component (6 boxes) ───────────────────────────────────────────
function OtpBoxes({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const inputs = useRef<(HTMLInputElement | null)[]>([])

  const handleInput = (i: number, v: string) => {
    const digit = v.replace(/\D/g, '').slice(-1)
    const arr = value.padEnd(6, ' ').split('')
    arr[i] = digit || ' '
    const next = arr.join('').trimEnd()
    onChange(next)
    if (digit && i < 5) inputs.current[i + 1]?.focus()
  }

  const handleKeyDown = (i: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace') {
      const arr = value.padEnd(6, ' ').split('')
      if (!arr[i]?.trim() && i > 0) {
        arr[i - 1] = ' '
        onChange(arr.join('').trimEnd())
        inputs.current[i - 1]?.focus()
      } else {
        arr[i] = ' '
        onChange(arr.join('').trimEnd())
      }
    }
  }

  return (
    <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', marginBottom: '20px' }}>
      {Array.from({ length: 6 }).map((_, i) => (
        <input
          key={i}
          ref={el => { inputs.current[i] = el }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={value[i]?.trim() || ''}
          onChange={e => handleInput(i, e.target.value)}
          onKeyDown={e => handleKeyDown(i, e)}
          onFocus={e => e.target.select()}
          style={{
            width: '46px', height: '54px',
            textAlign: 'center',
            fontSize: '1.5rem', fontWeight: 700,
            border: `2px solid ${value[i]?.trim() ? '#1976D2' : '#d0daea'}`,
            borderRadius: '10px',
            outline: 'none',
            background: value[i]?.trim() ? '#E3F2FD' : '#fff',
            color: '#1976D2',
            transition: 'all 0.15s',
          }}
        />
      ))}
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function LoginPage() {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()

  // Step: 'login' | 'otp'
  const [step, setStep] = useState<'login' | 'otp'>('login')
  const [loginEmail, setLoginEmail] = useState('')
  const [maskedEmail, setMaskedEmail] = useState('')
  const [showPass, setShowPass] = useState(false)

  // OTP state
  const [otpValue, setOtpValue] = useState('')
  const [otpError, setOtpError] = useState('')
  const [otpSuccess, setOtpSuccess] = useState(false)

  // Resend cooldown
  const [cooldown, setCooldown] = useState(0)
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const startCooldown = (secs = 60) => {
    setCooldown(secs)
    if (cooldownRef.current) clearInterval(cooldownRef.current)
    cooldownRef.current = setInterval(() => {
      setCooldown(c => {
        if (c <= 1) { clearInterval(cooldownRef.current!); return 0 }
        return c - 1
      })
    }, 1000)
  }

  useEffect(() => () => { if (cooldownRef.current) clearInterval(cooldownRef.current) }, [])

  // ── Step 1: Login mutation ────────────────────────────────────────────────
  const { register, handleSubmit, formState: { errors } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  })

  const loginMutation = useMutation({
    mutationFn: (data: LoginForm) => authApi.login(data),
    onSuccess: (data, variables) => {
      setLoginEmail(variables.email)
      setMaskedEmail(data.maskedEmail || variables.email)
      setStep('otp')
      startCooldown(60)
    },
  })

  // ── Step 2: Verify OTP mutation ───────────────────────────────────────────
  const verifyMutation = useMutation({
    mutationFn: () => authApi.verifyLoginOtp(loginEmail, otpValue.trim()),
    onSuccess: (data) => {
      setOtpSuccess(true)
      setAuth({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        userId: data.userId,
        role: data.role,
      })
      setTimeout(() => {
        if (data.role === 'ADMIN') navigate('/admin')
        else if (data.role === 'CONSUMER') navigate('/consumer')
        else navigate('/dashboard')
      }, 600)
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error || 'Invalid OTP. Please try again.'
      setOtpError(msg)
    },
  })

  // ── Resend OTP mutation ───────────────────────────────────────────────────
  const resendMutation = useMutation({
    mutationFn: () => authApi.resendOtp(loginEmail),
    onSuccess: () => {
      setOtpValue('')
      setOtpError('')
      startCooldown(60)
    },
    onError: (err: any) => {
      setOtpError(err?.response?.data?.error || 'Failed to resend OTP.')
    },
  })

  const handleVerify = () => {
    if (otpValue.trim().length < 6) {
      setOtpError('Please enter all 6 digits.')
      return
    }
    setOtpError('')
    verifyMutation.mutate()
  }

  // ── Render: Login Card ────────────────────────────────────────────────────
  const loginCard = (
    <div className="card fade-in" style={{ padding: '32px' }}>
      <form onSubmit={handleSubmit(d => loginMutation.mutate(d))}>
        <div className="form-group">
          <label className="form-label" htmlFor="email">
            <Mail size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
            Email Address
          </label>
          <input
            id="email" type="email"
            className={`form-input ${errors.email ? 'error' : ''}`}
            placeholder="you@example.com"
            {...register('email')}
          />
          {errors.email && <span className="form-error">{errors.email.message}</span>}
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="password">
            <Lock size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
            Password
          </label>
          <div style={{ position: 'relative' }}>
            <input
              id="password"
              type={showPass ? 'text' : 'password'}
              className={`form-input ${errors.password ? 'error' : ''}`}
              placeholder="Min. 6 characters"
              style={{ paddingRight: '44px' }}
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPass(p => !p)}
              style={{
                position: 'absolute', right: '12px', top: '50%',
                transform: 'translateY(-50%)',
                background: 'none', border: 'none', cursor: 'pointer',
                color: '#64748b', display: 'flex', alignItems: 'center',
              }}
            >
              {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {errors.password && <span className="form-error">{errors.password.message}</span>}
        </div>

        {loginMutation.isError && (
          <div style={{
            padding: '10px 14px', background: '#fef2f2',
            border: '1px solid #fca5a5', borderRadius: '8px',
            color: '#dc2626', fontSize: '0.85rem', marginBottom: '14px',
          }}>
            {(loginMutation.error as any)?.response?.data?.message
              || 'Invalid email or password. Please try again.'}
          </div>
        )}

        <button
          type="submit"
          className="btn btn-primary w-full"
          style={{ justifyContent: 'center', marginTop: '8px', background: '#1976D2' }}
          disabled={loginMutation.isPending}
        >
          {loginMutation.isPending
            ? <><RefreshCw size={15} style={{ animation: 'spin 1s linear infinite' }} /> Sending OTP…</>
            : 'Sign In'}
        </button>
      </form>

      <div className="divider" />
      <p style={{ textAlign: 'center', fontSize: '0.875rem' }}>
        Don't have an account? <Link to="/register" style={{ color: '#1976D2', fontWeight: 600 }}>Create Account</Link>
      </p>
    </div>
  )

  // ── Render: OTP Card ──────────────────────────────────────────────────────
  const otpCard = (
    <div className="card fade-in" style={{ padding: '32px' }}>
      {/* Back button */}
      <button
        type="button"
        onClick={() => { setStep('login'); setOtpValue(''); setOtpError('') }}
        style={{
          display: 'flex', alignItems: 'center', gap: '6px',
          background: 'none', border: 'none', cursor: 'pointer',
          color: '#64748b', fontSize: '0.82rem', marginBottom: '20px', padding: 0,
        }}
      >
        <ArrowLeft size={15} /> Back to Sign In
      </button>

      <div style={{ textAlign: 'center', marginBottom: '24px' }}>
        <div style={{
          width: '56px', height: '56px', borderRadius: '50%',
          background: '#E3F2FD', display: 'flex', alignItems: 'center',
          justifyContent: 'center', margin: '0 auto 14px',
        }}>
          <Mail size={24} color="#1976D2" />
        </div>
        <h3 style={{ color: '#0f172a', marginBottom: '8px', fontSize: '1.1rem' }}>
          Check Your Email
        </h3>
        <p style={{ color: '#64748b', fontSize: '0.875rem', lineHeight: '1.5' }}>
          We've sent a 6-digit OTP to<br />
          <strong style={{ color: '#1976D2' }}>{maskedEmail}</strong>
        </p>
      </div>

      {otpSuccess ? (
        <div style={{
          textAlign: 'center', padding: '20px',
          color: '#16a34a', display: 'flex',
          flexDirection: 'column', alignItems: 'center', gap: '8px',
        }}>
          <CheckCircle size={40} />
          <div style={{ fontWeight: 600, fontSize: '1rem' }}>Verified! Redirecting…</div>
        </div>
      ) : (
        <>
          <OtpBoxes value={otpValue} onChange={v => { setOtpValue(v); setOtpError('') }} />

          {otpError && (
            <div style={{
              padding: '10px 14px', background: '#fef2f2',
              border: '1px solid #fca5a5', borderRadius: '8px',
              color: '#dc2626', fontSize: '0.85rem', marginBottom: '14px',
              textAlign: 'center',
            }}>
              {otpError}
            </div>
          )}

          <button
            type="button"
            className="btn btn-primary w-full"
            style={{ justifyContent: 'center', background: '#1976D2' }}
            onClick={handleVerify}
            disabled={verifyMutation.isPending || otpValue.trim().length < 6}
          >
            {verifyMutation.isPending
              ? <><RefreshCw size={15} style={{ animation: 'spin 1s linear infinite' }} /> Verifying…</>
              : 'Verify OTP & Sign In'}
          </button>

          <div style={{ textAlign: 'center', marginTop: '16px' }}>
            {cooldown > 0 ? (
              <span style={{ color: '#94a3b8', fontSize: '0.82rem' }}>
                Resend OTP in <strong style={{ color: '#1976D2' }}>{cooldown}s</strong>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => resendMutation.mutate()}
                disabled={resendMutation.isPending}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: '#1976D2', fontSize: '0.85rem', fontWeight: 600,
                  textDecoration: 'underline',
                }}
              >
                {resendMutation.isPending ? 'Sending…' : 'Resend OTP'}
              </button>
            )}
          </div>

          <div style={{
            marginTop: '16px', padding: '10px 14px',
            background: '#E3F2FD', borderRadius: '8px',
            fontSize: '0.78rem', color: '#1565C0',
          }}>
            📧 OTP sent to your registered email. It expires in <strong>5 minutes</strong>.
            Check your spam folder if not received.
          </div>
        </>
      )}
    </div>
  )

  // ── Main Render ───────────────────────────────────────────────────────────
  return (
    <div className="auth-page">
      <div className="auth-card fade-in">
        {/* Logo */}
        <div className="auth-logo" style={{ marginBottom: '28px' }}>
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            gap: '10px', marginBottom: '10px',
          }}>
            <div style={{
              background: '#1976D2', borderRadius: '12px',
              padding: '10px', display: 'flex',
            }}>
              <Zap size={26} color="#fff" fill="#fff" />
            </div>
            <span style={{
              fontSize: '2rem', fontWeight: 800,
              color: '#1976D2', fontFamily: 'Outfit, sans-serif',
            }}>
              ProsumeX
            </span>
          </div>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            {step === 'login'
              ? 'Sign in to your Peer Energy Trading account'
              : 'Enter the OTP sent to your email'}
          </p>
        </div>

        {step === 'login' ? loginCard : otpCard}
      </div>
    </div>
  )
}
