import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { authApi } from '../api'
import { useAuthStore } from '../store/authStore'
import { ErrorMessage } from '../components/common'
import { Zap } from 'lucide-react'

const schema = z.object({
  fullName: z.string().min(2, 'Full name required'),
  email: z.string().email('Valid email required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string(),
}).refine(d => d.password === d.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})
type FormData = z.infer<typeof schema>

export default function RegisterPage() {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  const mutation = useMutation({
    mutationFn: (data: Omit<FormData, 'confirmPassword'>) => authApi.register(data),
    onSuccess: (data) => {
      setAuth({ accessToken: data.accessToken, refreshToken: data.refreshToken, userId: data.userId, role: data.role })
      navigate('/dashboard')
    },
  })

  const onSubmit = ({ confirmPassword: _, ...rest }: FormData) => mutation.mutate(rest)

  return (
    <div className="auth-page">
      <div className="auth-card fade-in">
        <div className="auth-logo">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '8px' }}>
            <div style={{ background: 'var(--grad-primary)', borderRadius: '10px', padding: '8px', display: 'flex' }}>
              <Zap size={24} color="#080c14" />
            </div>
          </div>
          <h1>ProsumeX</h1>
          <p>Create your prosumer trading account</p>
        </div>

        <div className="card">
          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="form-group">
              <label className="form-label" htmlFor="reg-name">Full Name</label>
              <input id="reg-name" type="text" className={`form-input ${errors.fullName ? 'error' : ''}`}
                placeholder="Jane Smith" {...register('fullName')} />
              {errors.fullName && <span className="form-error">{errors.fullName.message}</span>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-email">Email Address</label>
              <input id="reg-email" type="email" className={`form-input ${errors.email ? 'error' : ''}`}
                placeholder="you@example.com" {...register('email')} />
              {errors.email && <span className="form-error">{errors.email.message}</span>}
            </div>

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

            {mutation.isError && (
              <div className="mt-md">
                <ErrorMessage message="Registration failed. Email may already be in use." />
              </div>
            )}

            <button id="register-submit" type="submit" className="btn btn-primary w-full mt-md"
              disabled={mutation.isPending} style={{ justifyContent: 'center' }}>
              {mutation.isPending ? 'Creating account…' : 'Create Account'}
            </button>
          </form>

          <div className="divider" />
          <p style={{ textAlign: 'center', fontSize: '0.875rem' }}>
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
