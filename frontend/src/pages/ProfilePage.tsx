import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { prosumerApi } from '../api'
import { LoadingSpinner, ErrorMessage } from '../components/common'
import { User, Save } from 'lucide-react'

const schema = z.object({
  address: z.string().optional(),
  gridConnectionId: z.string().optional(),
  solarCapacityKw: z.coerce.number().min(0).optional(),
  batteryCapacityKwh: z.coerce.number().min(0).optional(),
})
type FormData = z.infer<typeof schema>

export default function ProfilePage() {
  const qc = useQueryClient()

  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: prosumerApi.getMyProfile,
  })

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    values: profile ? {
      address: profile.address ?? '',
      gridConnectionId: profile.gridConnectionId ?? '',
      solarCapacityKw: profile.solarCapacityKw ?? 0,
      batteryCapacityKwh: profile.batteryCapacityKwh ?? 0,
    } : undefined,
  })

  const createMutation = useMutation({
    mutationFn: (data: FormData) => prosumerApi.createProfile(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profile'] }),
  })

  const updateMutation = useMutation({
    mutationFn: (data: FormData) => prosumerApi.updateProfile(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profile'] }),
  })

  if (isLoading) return <LoadingSpinner />

  const onSubmit = (data: FormData) => {
    if (profile) updateMutation.mutate(data)
    else createMutation.mutate(data)
  }

  const mutation = profile ? updateMutation : createMutation

  return (
    <div className="fade-in">
      <div className="page-header">
        <div className="page-title">
          <h2>Prosumer Profile</h2>
          <p>Manage your grid connection and installation details</p>
        </div>
      </div>

      <div style={{ maxWidth: '600px' }}>
        <div className="card mb-lg">
          <div className="flex items-center gap-md mb-lg">
            <div className="stat-icon"><User size={20} /></div>
            <div>
              <h3 style={{ marginBottom: '2px' }}>Installation Details</h3>
              <p style={{ fontSize: '0.85rem' }}>
                {profile ? `Profile ID: ${profile.id?.slice(0, 8)}…` : 'No profile yet — fill in to get started'}
              </p>
            </div>
          </div>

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

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label" htmlFor="profile-solar">Solar Capacity (kW)</label>
                <input id="profile-solar" type="number" step="0.1" className="form-input"
                  placeholder="5.0" {...register('solarCapacityKw')} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="profile-battery">Battery Capacity (kWh)</label>
                <input id="profile-battery" type="number" step="0.1" className="form-input"
                  placeholder="10.0" {...register('batteryCapacityKwh')} />
              </div>
            </div>

            {mutation.isError && <ErrorMessage message="Failed to save profile." />}
            {mutation.isSuccess && (
              <div style={{ color: 'var(--clr-primary)', fontSize: '0.875rem', marginBottom: '12px' }}>
                ✓ Profile saved successfully
              </div>
            )}

            <button id="profile-save" type="submit" className="btn btn-primary"
              disabled={mutation.isPending}>
              <Save size={16} />
              {mutation.isPending ? 'Saving…' : profile ? 'Update Profile' : 'Create Profile'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
