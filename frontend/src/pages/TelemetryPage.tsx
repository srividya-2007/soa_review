import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { prosumerApi } from '../api'
import { LoadingSpinner, ErrorMessage, EmptyState, StatusBadge } from '../components/common'
import { Radio, Plus, X, TrendingUp, TrendingDown, Zap } from 'lucide-react'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts'

const schema = z.object({
  generatedKwh: z.coerce.number().min(0, 'Must be ≥ 0'),
  consumedKwh: z.coerce.number().min(0, 'Must be ≥ 0'),
  source: z.enum(['METER', 'SIMULATED']),
})
type FormData = z.infer<typeof schema>

export default function TelemetryPage() {
  const [showForm, setShowForm] = useState(false)
  const [page, setPage] = useState(0)
  const qc = useQueryClient()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['telemetry', page],
    queryFn: () => prosumerApi.getTelemetry({ page, size: 20 }),
    refetchInterval: 15_000,
  })

  const { data: summary } = useQuery({
    queryKey: ['telemetry-summary'],
    queryFn: prosumerApi.getTelemetrySummary,
    refetchInterval: 15_000,
  })

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { source: 'SIMULATED' },
  })

  const ingestMutation = useMutation({
    mutationFn: prosumerApi.ingestTelemetry,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['telemetry'] })
      qc.invalidateQueries({ queryKey: ['telemetry-summary'] })
      qc.invalidateQueries({ queryKey: ['telemetry-history'] })
      qc.invalidateQueries({ queryKey: ['telemetry-latest'] })
      qc.invalidateQueries({ queryKey: ['my-profile'] })
      qc.invalidateQueries({ queryKey: ['profile'] })
      reset()
      setShowForm(false)
    },
  })

  // Prepare chart data (last 20 readings, oldest first)
  const chartData = data?.content
    ? [...data.content].reverse().map((r: any) => ({
        time: new Date(r.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        generated: Number(Number(r.generatedKwh).toFixed(2)),
        consumed: Number(Number(r.consumedKwh).toFixed(2)),
        net: Number(Number(r.netKwh).toFixed(2)),
      }))
    : []

  if (isLoading) return <LoadingSpinner />

  return (
    <div className="fade-in">
      <div className="page-header">
        <div className="page-title">
          <h2>Telemetry</h2>
          <p>Energy generation and consumption readings from your installation</p>
        </div>
        <button id="ingest-telemetry-btn" className="btn btn-primary" onClick={() => setShowForm(true)}>
          <Plus size={18} /> Add Reading
        </button>
      </div>

      {/* Summary cards */}
      {summary && (
        <div className="grid-cards grid-3 mb-xl">
          <div className="card stat-card">
            <div className="stat-icon"><Zap size={20} /></div>
            <div className="stat-label">Total Generated</div>
            <div className="stat-value primary">{Number(summary.totalGeneratedKwh).toFixed(2)} <span style={{ fontSize: '1rem' }}>kWh</span></div>
          </div>
          <div className="card stat-card">
            <div className="stat-icon accent"><TrendingDown size={20} /></div>
            <div className="stat-label">Total Consumed</div>
            <div className="stat-value">{Number(summary.totalConsumedKwh).toFixed(2)} <span style={{ fontSize: '1rem' }}>kWh</span></div>
          </div>
          <div className="card stat-card">
            <div className="stat-icon"><TrendingUp size={20} /></div>
            <div className="stat-label">Available Surplus</div>
            <div className="stat-value primary">{Number(summary.availableSurplusKwh).toFixed(2)} <span style={{ fontSize: '1rem' }}>kWh</span></div>
          </div>
        </div>
      )}

      {/* Chart */}
      {chartData.length > 1 && (
        <div className="card mb-xl">
          <h3 style={{ marginBottom: '20px' }}>Generation vs Consumption</h3>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="gradGen" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22d3a0" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#22d3a0" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradCon" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 11 }} />
              <YAxis stroke="#64748b" tick={{ fontSize: 11 }} />
              <Tooltip
                contentStyle={{ background: '#1a2235', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px', color: '#f1f5f9' }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Area type="monotone" dataKey="generated" name="Generated kWh" stroke="#22d3a0" fill="url(#gradGen)" strokeWidth={2} />
              <Area type="monotone" dataKey="consumed" name="Consumed kWh" stroke="#6366f1" fill="url(#gradCon)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Ingest Modal */}
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal card fade-in" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-lg">
              <h3>Add Telemetry Reading</h3>
              <button className="btn btn-icon btn-secondary" onClick={() => setShowForm(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSubmit(d => ingestMutation.mutate(d))}>
              <div className="form-group">
                <label className="form-label" htmlFor="tel-gen">Generated (kWh)</label>
                <input id="tel-gen" type="number" step="0.01" className={`form-input ${errors.generatedKwh ? 'error' : ''}`}
                  placeholder="e.g. 8.5" {...register('generatedKwh')} />
                {errors.generatedKwh && <span className="form-error">{errors.generatedKwh.message}</span>}
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="tel-con">Consumed (kWh)</label>
                <input id="tel-con" type="number" step="0.01" className={`form-input ${errors.consumedKwh ? 'error' : ''}`}
                  placeholder="e.g. 3.2" {...register('consumedKwh')} />
                {errors.consumedKwh && <span className="form-error">{errors.consumedKwh.message}</span>}
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="tel-source">Source</label>
                <select id="tel-source" className="form-input" {...register('source')}>
                  <option value="SIMULATED">SIMULATED</option>
                  <option value="METER">METER</option>
                </select>
              </div>
              {ingestMutation.isError && (
                <ErrorMessage message={(ingestMutation.error as any)?.response?.data?.message || (ingestMutation.error as any)?.response?.data?.error || 'Failed to ingest reading.'} />
              )}
              <div className="flex gap-md mt-md">
                <button type="button" className="btn btn-secondary w-full" onClick={() => setShowForm(false)}>Cancel</button>
                <button id="telemetry-submit" type="submit" className="btn btn-primary w-full"
                  disabled={ingestMutation.isPending} style={{ justifyContent: 'center' }}>
                  {ingestMutation.isPending ? 'Saving…' : 'Record Reading'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isError && <ErrorMessage message="Failed to load telemetry." />}

      {data?.content?.length === 0 ? (
        <EmptyState icon={<Radio />} title="No readings yet" description="Add a simulated reading to get started." />
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Recorded At</th>
                  <th>Generated (kWh)</th>
                  <th>Consumed (kWh)</th>
                  <th>Net (kWh)</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {data?.content?.map((r: any) => (
                  <tr key={r.id}>
                    <td className="text-muted">{new Date(r.recordedAt).toLocaleString()}</td>
                    <td className="text-primary">{Number(r.generatedKwh).toFixed(4)}</td>
                    <td>{Number(r.consumedKwh).toFixed(4)}</td>
                    <td style={{ color: Number(r.netKwh) >= 0 ? 'var(--clr-primary)' : 'var(--clr-danger)', fontWeight: 600 }}>
                      {Number(r.netKwh) >= 0 ? '+' : ''}{Number(r.netKwh).toFixed(4)}
                    </td>
                    <td><StatusBadge status={r.source} /></td>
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
