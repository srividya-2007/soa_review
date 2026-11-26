import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { authApi } from '../api'
import { useAuthStore } from '../store/authStore'
import { ErrorMessage } from '../components/common'
import { Zap, Sun, ShoppingBag, Info } from 'lucide-react'

const schema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address'),
  phone: z.string().min(10, 'Please enter a valid phone number').optional().or(z.literal('')),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string(),
  role: z.enum(['PROSUMER', 'CONSUMER'], { required_error: 'Please select a role' }),
}).refine(d => d.password === d.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})
type FormData = z.infer<typeof schema>

const ROLE_INFO = {
  PROSUMER: {
    icon: <Sun size={22} />,
    title: 'Prosumer',
    desc: 'Generate renewable energy and sell your surplus to others on the marketplace.',
  },
  CONSUMER: {
    icon: <ShoppingBag size={22} />,
    title: 'Consumer',
    desc: 'Purchase clean renewable energy directly from local prosumers at fair prices.',
  },
}

export default function RegisterPage() {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()
  const [selectedRole, setSelectedRole] = useState<'PROSUMER' | 'CONSUMER'>('PROSUMER')

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { role: 'PROSUMER' },
  })

  const mutation = useMutation({
    mutationFn: (data: Omit<FormData, 'confirmPassword'>) => authApi.register(data),
    onSuccess: (data) => {
      setAuth({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        userId: data.userId,
        role: data.role,
      })
      if (data.role === 'ADMIN') navigate('/admin')
      else if (data.role === 'CONSUMER') navigate('/consumer')
      else navigate('/dashboard')
    },
  })

  const onSubmit = ({ confirmPassword: _, ...rest }: FormData) => mutation.mutate(rest)

  const handleRoleSelect = (role: 'PROSUMER' | 'CONSUMER') => {
    setSelectedRole(role)
    setValue('role', role)
  }

  return (
    <div className="auth-page">
      <div className="auth-card fade-in" style={{ maxWidth: '520px' }}>
        <div className="auth-logo">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: '8px' }}>
            <div style={{ background: '#1976D2', borderRadius: '12px', padding: '8px', display: 'flex' }}>
              <Zap size={24} color="#fff" fill="#fff" />
            </div>
            <span style={{ fontSize: '2rem', fontWeight: 800, color: '#1976D2', fontFamily: 'Outfit, sans-serif' }}>
              ProsumeX
            </span>
          </div>
          <p>Create your account to start trading renewable energy</p>
        </div>

        <div className="card">
          {/* Role Selection */}
          <div style={{ marginBottom: '24px' }}>
            <label className="form-label" style={{ marginBottom: '10px', display: 'block' }}>
              Select Your Role
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              {(['PROSUMER', 'CONSUMER'] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => handleRoleSelect(role)}
                  style={{
                    padding: '16px',
                    border: `2px solid ${selectedRole === role ? '#1976D2' : 'var(--clr-border)'}`,
                    borderRadius: 'var(--radius-lg)',
                    background: selectedRole === role ? '#E3F2FD' : 'var(--clr-surface)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.2s',
                  }}
                >
                  <div style={{ color: selectedRole === role ? '#1976D2' : 'var(--clr-text-400)', marginBottom: '8px' }}>
                    {ROLE_INFO[role].icon}
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '0.95rem', color: selectedRole === role ? '#1976D2' : 'var(--clr-text-100)', marginBottom: '4px' }}>
                    {ROLE_INFO[role].title}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--clr-text-500)', lineHeight: '1.4' }}>
                    {ROLE_INFO[role].desc}
                  </div>
                </button>
              ))}
            </div>
            {errors.role && <span className="form-error">{errors.role.message}</span>}
          </div>

          {/* Admin note */}
          <div style={{
            display: 'flex', gap: '8px', alignItems: 'flex-start',
            background: '#E3F2FD', border: '1px solid #90CAF9',
            borderRadius: '8px', padding: '10px 12px', marginBottom: '20px',
            fontSize: '0.8rem', color: '#1565C0',
          }}>
            <Info size={14} style={{ marginTop: '2px', flexShrink: 0 }} />
            Admin accounts are created by system administrators only and are not available through public registration.
          </div>

          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="form-group">
              <label className="form-label" htmlFor="reg-name">Full Name</label>
              <input id="reg-name" type="text" className={`form-input ${errors.fullName ? 'error' : ''}`}
                placeholder="e.g. Jane Smith" {...register('fullName')} />
              {errors.fullName && <span className="form-error">{errors.fullName.message}</span>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-email">Email Address</label>
              <input id="reg-email" type="email" className={`form-input ${errors.email ? 'error' : ''}`}
                placeholder="you@example.com" {...register('email')} />
              {errors.email && <span className="form-error">{errors.email.message}</span>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-phone">Phone Number</label>
              <input id="reg-phone" type="tel" className={`form-input ${errors.phone ? 'error' : ''}`}
                placeholder="+91 9876543210" {...register('phone')} />
              {errors.phone && <span className="form-error">{errors.phone.message}</span>}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label" htmlFor="reg-password">Password</label>
                <input id="reg-password" type="password" className={`form-input ${errors.password ? 'error' : ''}`}
                  placeholder="Min. 6 characters" {...register('password')} />
                {errors.password && <span className="form-error">{errors.password.message}</span>}
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="reg-confirm">Confirm Password</label>
                <input id="reg-confirm" type="password" className={`form-input ${errors.confirmPassword ? 'error' : ''}`}
                  placeholder="Repeat password" {...register('confirmPassword')} />
                {errors.confirmPassword && <span className="form-error">{errors.confirmPassword.message}</span>}
              </div>
            </div>

            <input type="hidden" {...register('role')} />

            {mutation.isError && (
              <div className="mt-md">
                <ErrorMessage message={
                  (mutation.error as any)?.response?.status === 409
                    ? 'This email is already registered. Please login instead.'
                    : 'Registration failed. Please check your details and try again.'
                } />
              </div>
            )}

            {mutation.isSuccess && (
              <div style={{ padding: '10px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', color: '#15803d', fontSize: '0.875rem', marginBottom: '12px' }}>
                ✓ Account created successfully! Redirecting…
              </div>
            )}

            <button type="submit" className="btn btn-primary w-full mt-md"
              disabled={mutation.isPending}
              style={{ justifyContent: 'center', background: '#1976D2' }}>
              {mutation.isPending ? 'Creating account…' : `Create ${ROLE_INFO[selectedRole].title} Account`}
            </button>
          </form>

          <div className="divider" />
          <p style={{ textAlign: 'center', fontSize: '0.875rem' }}>
            Already have an account? <Link to="/login" style={{ color: '#1976D2', fontWeight: 600 }}>Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
