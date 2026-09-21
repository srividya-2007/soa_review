import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { marketApi } from '../api'
import { LoadingSpinner, ErrorMessage, EmptyState, StatusBadge } from '../components/common'
import { Plus, ShoppingCart, Zap, X } from 'lucide-react'

const orderSchema = z.object({
  requestedEnergyKwh: z.coerce.number().positive('Must be greater than 0'),
  maximumPricePerKwh: z.coerce.number().positive('Must be greater than 0'),
})
type OrderForm = z.infer<typeof orderSchema>

export default function OrdersPage() {
  const [showForm, setShowForm] = useState(false)
  const [page, setPage] = useState(0)
  const [matchResult, setMatchResult] = useState<any>(null)
  const qc = useQueryClient()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['orders', page],
    queryFn: () => marketApi.getOrders({ page, size: 10 }),
    refetchInterval: 15_000,
  })

  const { register, handleSubmit, reset, formState: { errors } } = useForm<OrderForm>({
    resolver: zodResolver(orderSchema),
  })

  const createMutation = useMutation({
    mutationFn: marketApi.createOrder,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['orders'] }); reset(); setShowForm(false) },
  })

  const matchMutation = useMutation({
    mutationFn: marketApi.matchOrder,
    onSuccess: (data) => { setMatchResult(data); qc.invalidateQueries({ queryKey: ['orders'] }) },
  })

  const cancelMutation = useMutation({
    mutationFn: marketApi.cancelOrder,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['orders'] }),
  })

  if (isLoading) return <LoadingSpinner />

  return (
    <div className="fade-in">
      <div className="page-header">
        <div className="page-title">
          <h2>Buy Orders</h2>
          <p>Create and manage your energy purchase orders</p>
        </div>
        <button id="create-order-btn" className="btn btn-primary" onClick={() => setShowForm(true)}>
          <Plus size={18} /> New Order
        </button>
      </div>

      {/* Match Result Banner */}
      {matchResult && (
        <div className="card mb-lg fade-in" style={{ borderColor: 'var(--clr-primary)', background: 'var(--clr-primary-glow)' }}>
          <div className="flex items-center justify-between">
            <div>
              <strong>Match Result: </strong>
              <StatusBadge status={matchResult.matchingStatus} />
              <span style={{ marginLeft: '12px', fontSize: '0.85rem', color: 'var(--clr-text-300)' }}>
                {matchResult.matches?.length} transaction(s) created
              </span>
            </div>
            <button className="btn btn-icon btn-secondary btn-sm" onClick={() => setMatchResult(null)}><X size={14} /></button>
          </div>
          {matchResult.matches?.map((m: any) => (
            <div key={m.transactionId} style={{ marginTop: '8px', fontSize: '0.82rem', color: 'var(--clr-text-300)', borderTop: '1px solid var(--clr-border)', paddingTop: '8px' }}>
              <Zap size={12} style={{ display: 'inline', marginRight: '4px' }} />
              {Number(m.energyKwh).toFixed(2)} kWh @ ₹{Number(m.pricePerKwh).toFixed(2)} =
              <strong style={{ color: 'var(--clr-primary)' }}> ₹{Number(m.totalAmount).toFixed(2)}</strong>
            </div>
          ))}
        </div>
      )}

      {/* Create Order Modal */}
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal card fade-in" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-lg">
              <h3>Create Buy Order</h3>
              <button className="btn btn-icon btn-secondary" onClick={() => setShowForm(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSubmit(d => createMutation.mutate(d))}>
              <div className="form-group">
                <label className="form-label" htmlFor="order-amount">Requested Energy (kWh)</label>
                <input id="order-amount" type="number" step="0.01" className={`form-input ${errors.requestedEnergyKwh ? 'error' : ''}`}
                  placeholder="e.g. 5.0" {...register('requestedEnergyKwh')} />
                {errors.requestedEnergyKwh && <span className="form-error">{errors.requestedEnergyKwh.message}</span>}
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="order-max-price">Maximum Price / kWh (₹)</label>
                <input id="order-max-price" type="number" step="0.01" className={`form-input ${errors.maximumPricePerKwh ? 'error' : ''}`}
                  placeholder="e.g. 6.00" {...register('maximumPricePerKwh')} />
                {errors.maximumPricePerKwh && <span className="form-error">{errors.maximumPricePerKwh.message}</span>}
                <span className="form-hint">Will only match listings at or below this price</span>
              </div>
              {createMutation.isError && <ErrorMessage message="Failed to create order." />}
              <div className="flex gap-md mt-md">
                <button type="button" className="btn btn-secondary w-full" onClick={() => setShowForm(false)}>Cancel</button>
                <button id="order-submit" type="submit" className="btn btn-primary w-full"
                  disabled={createMutation.isPending} style={{ justifyContent: 'center' }}>
                  {createMutation.isPending ? 'Creating…' : 'Place Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isError && <ErrorMessage message="Failed to load orders." />}

      {data?.content?.length === 0 ? (
        <EmptyState icon={<ShoppingCart />} title="No orders yet" description="Create a buy order to start purchasing energy." />
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Requested kWh</th>
                  <th>Remaining kWh</th>
                  <th>Max Price / kWh</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data?.content?.map((o: any) => (
                  <tr key={o.id}>
                    <td className="table-mono">{o.id?.slice(0, 8)}…</td>
                    <td>{Number(o.requestedEnergyKwh).toFixed(2)}</td>
                    <td className="text-warn">{Number(o.remainingEnergyKwh).toFixed(2)}</td>
                    <td>₹ {Number(o.maximumPricePerKwh).toFixed(2)}</td>
                    <td><StatusBadge status={o.status} /></td>
                    <td className="text-muted">{new Date(o.createdAt).toLocaleDateString()}</td>
                    <td style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {['OPEN', 'PARTIALLY_MATCHED'].includes(o.status) && (
                        <>
                          <button className="btn btn-primary btn-sm"
                            onClick={() => matchMutation.mutate(o.id)}
                            disabled={matchMutation.isPending}>
                            <Zap size={12} /> Match
                          </button>
                          <button className="btn btn-danger btn-sm"
                            onClick={() => cancelMutation.mutate(o.id)}
                            disabled={cancelMutation.isPending}>
                            Cancel
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
