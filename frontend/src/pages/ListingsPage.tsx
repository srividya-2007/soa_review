import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { marketApi } from '../api'
import { LoadingSpinner, ErrorMessage, EmptyState, StatusBadge } from '../components/common'
import { Plus, Zap, X } from 'lucide-react'

const listingSchema = z.object({
  energyAmountKwh: z.coerce.number().positive('Must be greater than 0'),
  pricePerKwh: z.coerce.number().positive('Must be greater than 0'),
})
type ListingForm = z.infer<typeof listingSchema>

export default function ListingsPage() {
  const [showForm, setShowForm] = useState(false)
  const [page, setPage] = useState(0)
  const qc = useQueryClient()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['listings', page],
    queryFn: () => marketApi.getListings({ page, size: 10 }),
    refetchInterval: 15_000,
  })

  const { register, handleSubmit, reset, formState: { errors } } = useForm<ListingForm>({
    resolver: zodResolver(listingSchema),
  })

  const createMutation = useMutation({
    mutationFn: marketApi.createListing,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['listings'] }); reset(); setShowForm(false) },
  })

  const cancelMutation = useMutation({
    mutationFn: marketApi.cancelListing,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['listings'] }),
  })

  if (isLoading) return <LoadingSpinner />

  return (
    <div className="fade-in">
      <div className="page-header">
        <div className="page-title">
          <h2>Energy Listings</h2>
          <p>List your surplus renewable energy for sale</p>
        </div>
        <button id="create-listing-btn" className="btn btn-primary" onClick={() => setShowForm(true)}>
          <Plus size={18} /> New Listing
        </button>
      </div>

      {/* Create Listing Modal */}
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal card fade-in" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-lg">
              <h3>Create Energy Listing</h3>
              <button className="btn btn-icon btn-secondary" onClick={() => setShowForm(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSubmit(d => createMutation.mutate(d))}>
              <div className="form-group">
                <label className="form-label" htmlFor="listing-amount">Energy Amount (kWh)</label>
                <input id="listing-amount" type="number" step="0.01" className={`form-input ${errors.energyAmountKwh ? 'error' : ''}`}
                  placeholder="e.g. 10.5" {...register('energyAmountKwh')} />
                {errors.energyAmountKwh && <span className="form-error">{errors.energyAmountKwh.message}</span>}
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="listing-price">Price per kWh (₹)</label>
                <input id="listing-price" type="number" step="0.01" className={`form-input ${errors.pricePerKwh ? 'error' : ''}`}
                  placeholder="e.g. 5.50" {...register('pricePerKwh')} />
                {errors.pricePerKwh && <span className="form-error">{errors.pricePerKwh.message}</span>}
              </div>
              {createMutation.isError && <ErrorMessage message="Failed to create listing. Check your surplus." />}
              <div className="flex gap-md mt-md">
                <button type="button" className="btn btn-secondary w-full" onClick={() => setShowForm(false)}>Cancel</button>
                <button id="listing-submit" type="submit" className="btn btn-primary w-full"
                  disabled={createMutation.isPending} style={{ justifyContent: 'center' }}>
                  {createMutation.isPending ? 'Creating…' : 'Create Listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isError && <ErrorMessage message="Failed to load listings." />}

      {data?.content?.length === 0 ? (
        <EmptyState icon={<Zap />} title="No listings yet" description="Create your first energy listing to start trading." />
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Total kWh</th>
                  <th>Available kWh</th>
                  <th>Price / kWh</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data?.content?.map((l: any) => (
                  <tr key={l.id}>
                    <td className="table-mono">{l.id?.slice(0, 8)}…</td>
                    <td>{Number(l.energyAmountKwh).toFixed(2)}</td>
                    <td className="text-primary">{Number(l.availableAmountKwh).toFixed(2)}</td>
                    <td>₹ {Number(l.pricePerKwh).toFixed(2)}</td>
                    <td><StatusBadge status={l.status} /></td>
                    <td className="text-muted">{new Date(l.createdAt).toLocaleDateString()}</td>
                    <td>
                      {['OPEN', 'PARTIALLY_MATCHED'].includes(l.status) && (
                        <button className="btn btn-danger btn-sm"
                          onClick={() => cancelMutation.mutate(l.id)}
                          disabled={cancelMutation.isPending}>
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Pagination */}
          {data?.totalPages > 1 && (
            <div className="pagination">
              <button className="btn btn-secondary btn-sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>← Prev</button>
              <span style={{ fontSize: '0.85rem', color: 'var(--clr-text-500)' }}>Page {page + 1} of {data.totalPages}</span>
              <button className="btn btn-secondary btn-sm" disabled={page >= data.totalPages - 1} onClick={() => setPage(p => p + 1)}>Next →</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
