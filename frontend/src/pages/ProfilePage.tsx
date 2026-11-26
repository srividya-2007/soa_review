import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { prosumerApi, authApi } from '../api'
import { LoadingSpinner, ErrorMessage } from '../components/common'
import { User, Save, Mail, Phone, Shield } from 'lucide-react'
import { useAuthStore } from '../store/authStore'

const profileSchema = z.object({
  address: z.string().optional(),
  gridConnectionId: z.string().optional(),
  solarCapacityKw: z.coerce.number().min(0).optional(),
  batteryCapacityKwh: z.coerce.number().min(0).optional(),
})
type ProfileForm = z.infer<typeof profileSchema>

export default function ProfilePage() {
  const qc = useQueryClient()
  const { role, fullName } = useAuthStore()
  const isProsumer = role === 'PROSUMER'

  // Auth user info
  const { data: authUser } = useQuery({
    queryKey: ['auth-me'],
    queryFn: authApi.me,
  })

  // Prosumer profile (only relevant for prosumers)
  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: prosumerApi.getMyProfile,
    enabled: isProsumer,
    retry: false,
  })

  const { register, handleSubmit, formState: { errors } } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    values: profile ? {
      address: profile.address ?? '',
      gridConnectionId: profile.gridConnectionId ?? '',
      solarCapacityKw: profile.solarCapacityKw ?? 0,
      batteryCapacityKwh: profile.batteryCapacityKwh ?? 0,
    } : undefined,
  })

  const createMutation = useMutation({
    mutationFn: (data: ProfileForm) => prosumerApi.createProfile(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profile'] }),
  })

  const updateMutation = useMutation({
    mutationFn: (data: ProfileForm) => prosumerApi.updateProfile(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profile'] }),
  })

  if (isLoading && isProsumer) return <LoadingSpinner />

  const onSubmit = (data: ProfileForm) => {
    if (profile) updateMutation.mutate(data)
    else createMutation.mutate(data)
  }
  const mutation = profile ? updateMutation : createMutation

  const roleBadgeStyle = {
    PROSUMER: { bg: '#dbeafe', color: '#1d4ed8', label: 'Energy Producer (Prosumer)' },
    CONSUMER: { bg: '#d1fae5', color: '#059669', label: 'Energy Buyer (Consumer)' },
    ADMIN: { bg: '#fee2e2', color: '#dc2626', label: 'System Administrator' },
  }[role ?? 'PROSUMER'] ?? { bg: '#f1f5f9', color: '#475569', label: role }

  return (
    <div className="fade-in">
      <div className="page-header">
        <div className="page-title">
          <h2>My Profile</h2>
          <p>Manage your account information and installation details</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', maxWidth: '900px' }}>
        {/* Account Info Card */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px' }}>
            <div style={{
              width: '64px', height: '64px', borderRadius: '50%',
              background: 'var(--clr-primary)', color: '#fff',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1.5rem', fontWeight: 700,
            }}>
              {(fullName ?? authUser?.fullName ?? 'U').split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '1.1rem', color: '#1e293b' }}>
                {authUser?.fullName ?? fullName ?? 'Loading…'}
              </div>
              <span style={{
                display: 'inline-block', padding: '3px 10px', borderRadius: '12px',
                fontSize: '0.75rem', fontWeight: 600,
                background: roleBadgeStyle.bg, color: roleBadgeStyle.color,
                marginTop: '4px',
              }}>
                {roleBadgeStyle.label}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ color: 'var(--clr-primary)', flexShrink: 0 }}><Mail size={18} /></div>
              <div>
                <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Email</div>
                <div style={{ fontSize: '0.9rem', color: '#1e293b' }}>{authUser?.email ?? '—'}</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ color: 'var(--clr-primary)', flexShrink: 0 }}><Phone size={18} /></div>
              <div>
                <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Phone</div>
                <div style={{ fontSize: '0.9rem', color: '#1e293b' }}>{authUser?.phone ?? '—'}</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ color: 'var(--clr-primary)', flexShrink: 0 }}><Shield size={18} /></div>
              <div>
                <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Member Since</div>
                <div style={{ fontSize: '0.9rem', color: '#1e293b' }}>
                  {authUser?.createdAt ? new Date(authUser.createdAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' }) : '—'}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ color: 'var(--clr-primary)', flexShrink: 0 }}><User size={18} /></div>
              <div>
                <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>User ID</div>
                <div style={{ fontSize: '0.78rem', color: '#64748b', fontFamily: 'monospace' }}>{authUser?.id ?? '—'}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Installation Details (Prosumer only) */}
        {isProsumer && (
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
              <div style={{ color: 'var(--clr-primary)' }}><User size={20} /></div>
              <h3 style={{ margin: 0 }}>Installation Details</h3>
            </div>
            <p style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '20px' }}>
              {profile ? `Profile ID: ${profile.id?.slice(0, 8)}…` : 'No installation profile yet — fill in to get started'}
            </p>

            <form onSubmit={handleSubmit(onSubmit)}>
              <div className="form-group">
                <label className="form-label" htmlFor="profile-address">Address</label>
                <input id="profile-address" type="text" className="form-input"
                  placeholder="123 Solar Street, Hyderabad" {...register('address')} />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="profile-grid">Grid Connection ID</label>
                <input id="profile-grid" type="text" className="form-input"
                  placeholder="GRID-AP-0001" {...register('gridConnectionId')} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="profile-solar">Solar Capacity (kW)</label>
                  <input id="profile-solar" type="number" step="0.1" className="form-input"
                    placeholder="5.0" {...register('solarCapacityKw')} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="profile-battery">Battery (kWh)</label>
                  <input id="profile-battery" type="number" step="0.1" className="form-input"
                    placeholder="10.0" {...register('batteryCapacityKwh')} />
                </div>
              </div>

              {mutation.isError && <ErrorMessage message="Failed to save profile. Please try again." />}
              {mutation.isSuccess && (
                <div style={{ padding: '10px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', color: '#15803d', fontSize: '0.875rem', marginBottom: '12px' }}>
                  ✓ Installation profile saved successfully
                </div>
              )}

              <button id="profile-save" type="submit" className="btn btn-primary"
                disabled={mutation.isPending}>
                <Save size={16} />
                {mutation.isPending ? 'Saving…' : profile ? 'Update Profile' : 'Create Profile'}
              </button>
            </form>
          </div>
        )}

        {/* Consumer info panel */}
        {!isProsumer && (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', padding: '40px 24px' }}>
            <div style={{ color: 'var(--clr-primary)', marginBottom: '16px' }}><Shield size={40} /></div>
            <h3 style={{ marginBottom: '8px' }}>Account Secure</h3>
            <p style={{ fontSize: '0.875rem', color: '#64748b', maxWidth: '240px' }}>
              Your account is active and secured with BCrypt password hashing and JWT authentication.
            </p>
            <div style={{ marginTop: '20px', padding: '12px 20px', background: '#eff6ff', borderRadius: '10px', border: '1px solid #bfdbfe' }}>
              <div style={{ fontSize: '0.78rem', color: '#1d4ed8', fontWeight: 600 }}>Role: {role}</div>
              <div style={{ fontSize: '0.75rem', color: '#3b82f6', marginTop: '4px' }}>All energy purchases are secured and logged</div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
