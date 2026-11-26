import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { prosumerApi, marketApi, settlementApi } from '../api'
import { LoadingSpinner, StatusBadge, ErrorMessage } from '../components/common'
import {
  Zap, TrendingUp, DollarSign, FileText, Radio,
  CheckCircle, Activity, RefreshCw, ArrowUpRight,
  Sun, Battery, BarChart2, Play, Pause, Plus, X,
  HelpCircle, ChevronDown, ChevronUp, ShieldCheck, AlertCircle,
} from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import {
  ComposedChart, AreaChart, Area, Line, BarChart, Bar,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend,
} from 'recharts'

// ─── Telemetry Quick Form Schema ──────────────────────────────────────────────
const telemetrySchema = z.object({
  generatedKwh: z.coerce.number().min(0, 'Must be ≥ 0'),
  consumedKwh: z.coerce.number().min(0, 'Must be ≥ 0'),
  source: z.enum(['METER', 'SIMULATED']),
})
type TelemetryForm = z.infer<typeof telemetrySchema>

// ─── KPI Card ────────────────────────────────────────────────────────────────
function KpiCard({
  label, value, unit, sub, icon, color = '#1976D2', badge,
}: {
  label: string; value: string | number; unit?: string; sub?: string
  icon: React.ReactNode; color?: string; badge?: string
}) {
  return (
    <div
      style={{
        background: '#ffffff',
        borderRadius: '14px',
        padding: '18px 20px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 2px 10px rgba(25, 118, 210, 0.06)',
        position: 'relative',
        overflow: 'hidden',
        transition: 'transform 0.2s, box-shadow 0.2s',
      }}
    >
      <div style={{ position: 'absolute', right: -6, top: -6, opacity: 0.05, transform: 'scale(3.2)', color }}>
        {icon}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ background: `${color}15`, borderRadius: '10px', padding: '9px', display: 'flex', color }}>
          {icon}
        </div>
        {badge && (
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: '3px',
            fontSize: '0.7rem', fontWeight: 700, color: '#1976D2',
            background: '#E3F2FD', padding: '3px 9px', borderRadius: '999px',
          }}>
            <ArrowUpRight size={11} /> {badge}
          </span>
        )}
      </div>
      <div style={{ marginTop: '14px' }}>
        <div style={{ fontSize: '0.73rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          {label}
        </div>
        <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#0f172a', marginTop: '4px', lineHeight: 1.1 }}>
          {value}
          {unit && <span style={{ fontSize: '0.9rem', fontWeight: 500, color: '#64748b', marginLeft: '4px' }}>{unit}</span>}
        </div>
        {sub && <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '5px' }}>{sub}</div>}
      </div>
    </div>
  )
}

function LiveDot({ active }: { active: boolean }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: '6px',
      fontSize: '0.72rem', fontWeight: 700,
      color: active ? '#16a34a' : '#64748b',
      background: active ? '#f0fdf4' : '#f1f5f9',
      border: `1px solid ${active ? '#bbf7d0' : '#e2e8f0'}`,
      padding: '3px 10px', borderRadius: '999px',
    }}>
      <span style={{
        width: 7, height: 7, borderRadius: '50%',
        background: active ? '#16a34a' : '#94a3b8',
        animation: active ? 'px-pulse 1.5s ease-out infinite' : 'none',
        display: 'inline-block',
      }} />
      {active ? 'LIVE' : 'PAUSED'}
    </span>
  )
}

const ChartTooltip = ({ active, payload, label, suffix = '' }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background: '#0f172a', color: '#fff', borderRadius: '10px', padding: '10px 14px', fontSize: '0.78rem', boxShadow: '0 8px 24px rgba(15,23,42,0.25)' }}>
      <div style={{ color: '#93c5fd', fontWeight: 600, marginBottom: '4px' }}>{label}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginTop: '2px' }}>
          <span style={{ color: p.color }}>{p.name}:</span>
          <strong>{typeof p.value === 'number' ? p.value.toFixed(2) : p.value}{suffix}</strong>
        </div>
      ))}
    </div>
  )
}

export default function DashboardPage() {
  const { fullName } = useAuthStore()
  const qc = useQueryClient()

  const [pollMs, setPollMs] = useState<number>(5000)
  const [liveMeterActive, setLiveMeterActive] = useState(false)
  const [readingWindow, setReadingWindow] = useState<number>(20)
  const [showGuide, setShowGuide] = useState(false)
  const [showAddReading, setShowAddReading] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(new Date())

  // Check if user has a prosumer profile
  const { isError: profileMissing } = useQuery({
    queryKey: ['my-profile'],
    queryFn: prosumerApi.getMyProfile,
    retry: false,
  })

  const { data: telSummary, isLoading: telLoading, refetch: refetchSummary } = useQuery({
    queryKey: ['telemetry-summary'],
    queryFn: prosumerApi.getTelemetrySummary,
    refetchInterval: pollMs > 0 ? pollMs : false,
    retry: false,
  })

  const { data: telHistory, refetch: refetchHistory } = useQuery({
    queryKey: ['telemetry-history', readingWindow],
    queryFn: () => prosumerApi.getTelemetry({ page: 0, size: readingWindow }),
    refetchInterval: pollMs > 0 ? pollMs : false,
    retry: false,
  })

  const { data: latestTel } = useQuery({
    queryKey: ['telemetry-latest'],
    queryFn: prosumerApi.getLatestTelemetry,
    refetchInterval: pollMs > 0 ? pollMs : false,
    retry: false,
  })

  const { data: listings, refetch: refetchListings } = useQuery({
    queryKey: ['listings'],
    queryFn: () => marketApi.getListings({ page: 0, size: 50 }),
    refetchInterval: pollMs > 0 ? pollMs : false,
  })

  const { data: orders } = useQuery({
    queryKey: ['orders'],
    queryFn: () => marketApi.getOrders({ page: 0, size: 50 }),
    refetchInterval: pollMs > 0 ? pollMs : false,
  })

  const { data: settlementSummary } = useQuery({
    queryKey: ['settlement-summary'],
    queryFn: settlementApi.getSummary,
    refetchInterval: pollMs > 0 ? Math.max(pollMs, 10000) : false,
  })

  const { data: recentSettlements } = useQuery({
    queryKey: ['recent-settlements'],
    queryFn: () => settlementApi.getSettlements({ page: 0, size: 15 }),
    refetchInterval: pollMs > 0 ? Math.max(pollMs, 10000) : false,
  })

  const { data: verifyResult } = useQuery({
    queryKey: ['ledger-verify'],
    queryFn: settlementApi.verify,
    refetchInterval: 60_000,
  })

  const { register, handleSubmit, reset, formState: { errors } } = useForm<TelemetryForm>({
    resolver: zodResolver(telemetrySchema),
    defaultValues: { generatedKwh: 8.5, consumedKwh: 3.2, source: 'METER' },
  })

  const ingestMutation = useMutation({
    mutationFn: prosumerApi.ingestTelemetry,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['telemetry-summary'] })
      qc.invalidateQueries({ queryKey: ['telemetry-history'] })
      qc.invalidateQueries({ queryKey: ['telemetry-latest'] })
      qc.invalidateQueries({ queryKey: ['telemetry'] })
      setLastUpdated(new Date())
    },
  })

  // Optional live smart meter streamer — sends real simulated telemetry readings to backend every 5s
  useEffect(() => {
    if (!liveMeterActive || profileMissing) return
    const timer = setInterval(() => {
      const hour = new Date().getHours()
      const solarFactor = Math.max(0.2, Math.sin(((hour - 6) / 12) * Math.PI))
      const gen = Number((4 + solarFactor * 8 + Math.random() * 2.5).toFixed(2))
      const con = Number((2.2 + Math.random() * 3.0).toFixed(2))
      ingestMutation.mutate({ generatedKwh: gen, consumedKwh: con, source: 'SIMULATED' })
    }, 5000)
    return () => clearInterval(timer)
  }, [liveMeterActive, profileMissing])

  const handleManualRefresh = () => {
    refetchSummary()
    refetchHistory()
    refetchListings()
    setLastUpdated(new Date())
  }

  // Telemetry chart data — reverse newest-first to chronological, keep real numbers!
  const histArr: any[] = useMemo(() => {
    const raw = Array.isArray(telHistory) ? telHistory : telHistory?.content ?? []
    return [...raw].reverse()
  }, [telHistory])

  const telChartData = useMemo(() => histArr.map((r: any, idx: number) => ({
    time: r.recordedAt
      ? new Date(r.recordedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      : `R-${idx + 1}`,
    Generated: Number(Number(r.generatedKwh ?? 0).toFixed(2)),
    Consumed: Number(Number(r.consumedKwh ?? 0).toFixed(2)),
    Net: Number(Number(r.netKwh ?? 0).toFixed(2)),
  })), [histArr])

  // Real metrics
  const totalGenerated = Number(telSummary?.totalGeneratedKwh ?? 0)
  const totalConsumed = Number(telSummary?.totalConsumedKwh ?? 0)
  const latestConsumed = Number(latestTel?.consumedKwh ?? 0)
  const surplus = Number(telSummary?.availableSurplusKwh ?? 0)
  const totalEarned = Number(settlementSummary?.totalSettlementAmount ?? 0)
  const selfSufficiency = totalConsumed > 0 ? Math.min(100, Math.round((totalGenerated / totalConsumed) * 100)) : (totalGenerated > 0 ? 100 : 0)

  // Energy mix pie
  const energyMixData = [
    { name: 'Self-Consumed', value: Number(Math.min(totalGenerated, totalConsumed).toFixed(2)), color: '#0ea5e9' },
    { name: 'Exportable Surplus', value: Number(Math.max(0, totalGenerated - totalConsumed).toFixed(2)), color: '#1976D2' },
  ].filter(d => d.value > 0)

  // Market listings distribution
  const listingsArr: any[] = Array.isArray(listings) ? listings : listings?.content ?? []
  const activeListings = listingsArr.filter((l: any) => ['OPEN', 'PARTIALLY_MATCHED'].includes(l.status))
  const priceBuckets: Record<string, { range: string; listings: number; kWh: number }> = {}
  activeListings.forEach((l: any) => {
    const p = Number(l.pricePerKwh ?? 0)
    const floor = Math.floor(p)
    const range = `₹${floor}-${floor + 1}`
    if (!priceBuckets[range]) priceBuckets[range] = { range, listings: 0, kWh: 0 }
    priceBuckets[range].listings += 1
    priceBuckets[range].kWh += Number(l.availableAmountKwh ?? l.energyAmountKwh ?? 0)
  })
  const priceDistData = Object.values(priceBuckets).sort((a, b) => a.range.localeCompare(b.range))

  // Settlement trend (oldest -> newest)
  const settlementsArr: any[] = recentSettlements?.content ?? []
  const settlementTrend = useMemo(() => [...settlementsArr].reverse().map((s: any) => ({
    day: new Date(s.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
    Amount: Number(Number(s.totalAmount ?? 0).toFixed(2)),
    kWh: Number(Number(s.energyKwh ?? 0).toFixed(2)),
  })), [settlementsArr])

  const ordersArr: any[] = Array.isArray(orders) ? orders : orders?.content ?? []

  if (telLoading && !profileMissing) return <LoadingSpinner />

  return (
    <div className="fade-in" style={{ maxWidth: '1240px' }}>
      {/* ── Header & Live Stream Controls ── */}
      <div className="page-header" style={{ marginBottom: '20px' }}>
        <div className="page-title">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, color: '#0f172a' }}>Prosumer Command Center</h2>
            <LiveDot active={pollMs > 0} />
          </div>
          <p style={{ marginTop: '4px' }}>
            Welcome back{fullName ? `, ${fullName.split(' ')[0]}` : ''} · Real-time solar telemetry, market depth & settlement analytics
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Polling Interval Selector */}
          <select
            value={pollMs}
            onChange={e => setPollMs(Number(e.target.value))}
            aria-label="Refresh interval"
            style={{
              padding: '7px 12px', borderRadius: '10px', border: '1px solid #bfdbfe',
              background: '#fff', color: '#1e3a8a', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer',
            }}
          >
            <option value={3000}>Auto: 3s</option>
            <option value={5000}>Auto: 5s</option>
            <option value={15000}>Auto: 15s</option>
            <option value={30000}>Auto: 30s</option>
            <option value={0}>Auto: Paused</option>
          </select>

          <button
            className="btn btn-secondary btn-sm"
            onClick={handleManualRefresh}
            title={`Last updated: ${lastUpdated.toLocaleTimeString()}`}
          >
            <RefreshCw size={14} /> Refresh
          </button>

          {!profileMissing && (
            <>
              <button
                className="btn btn-sm"
                onClick={() => setLiveMeterActive(v => !v)}
                style={{
                  background: liveMeterActive ? '#fef2f2' : '#E3F2FD',
                  color: liveMeterActive ? '#dc2626' : '#1976D2',
                  border: `1px solid ${liveMeterActive ? '#fca5a5' : '#93c5fd'}`,
                }}
              >
                {liveMeterActive ? <><Pause size={14} /> Stop Meter Stream</> : <><Play size={14} /> Stream Meter Data</>}
              </button>

              <button className="btn btn-primary btn-sm" onClick={() => setShowAddReading(true)}>
                <Plus size={14} /> Add Reading
              </button>
            </>
          )}

          <button className="btn btn-secondary btn-sm" onClick={() => setShowGuide(g => !g)}>
            <HelpCircle size={14} /> Guide {showGuide ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
      </div>

      {/* ── Profile Setup Prompt if Missing ── */}
      {profileMissing && (
        <div style={{
          background: '#E3F2FD', border: '1px solid #90caf9', borderRadius: '14px',
          padding: '16px 20px', marginBottom: '20px',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <AlertCircle size={22} color="#1976D2" />
            <div>
              <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>Complete Your Prosumer Installation Profile</div>
              <div style={{ fontSize: '0.8rem', color: '#334155' }}>
                Set your solar capacity &amp; battery storage in Profile to start recording live telemetry and selling energy.
              </div>
            </div>
          </div>
          <Link to="/profile" className="btn btn-primary btn-sm">Setup Profile →</Link>
        </div>
      )}

      {/* ── Collapsible How-To Guide (Preserved Feature) ── */}
      {showGuide && (
        <div className="card mb-xl fade-in" style={{ borderLeft: '4px solid #1976D2', background: '#f0f7ff' }}>
          <h3 style={{ color: '#1976D2', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <HelpCircle size={18} /> Prosumer Guide — Selling &amp; Telemetry Workflow
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
            {[
              { step: '1', title: 'Setup Profile', desc: 'Configure solar kW & battery kWh capacity on the Profile page.' },
              { step: '2', title: 'Stream or Add Telemetry', desc: 'Use "Stream Meter Data" or "Add Reading" to push kWh generation to the live graph.' },
              { step: '3', title: 'List Surplus Energy', desc: 'Visit Energy Listings to publish kWh offers at your chosen ₹/kWh rate.' },
              { step: '4', title: 'Automated Matching & Ledger', desc: 'Consumer orders auto-match your listings and write SHA-256 settlement records.' },
            ].map(item => (
              <div key={item.step} style={{ padding: '14px', background: '#fff', borderRadius: '10px', border: '1px solid #bfdbfe' }}>
                <div style={{ width: 26, height: 26, borderRadius: '50%', background: '#1976D2', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.8rem', marginBottom: '8px' }}>
                  {item.step}
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.86rem', color: '#0f172a', marginBottom: '4px' }}>{item.title}</div>
                <div style={{ fontSize: '0.78rem', color: '#475569' }}>{item.desc}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── KPI Strip ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <KpiCard
          label="Total Generated" value={totalGenerated.toFixed(2)} unit="kWh"
          icon={<Sun size={20} />} color="#1976D2"
          sub={`${histArr.length} readings loaded`}
          badge={liveMeterActive ? 'Streaming' : undefined}
        />
        <KpiCard
          label="Latest Consumption" value={latestConsumed.toFixed(2)} unit="kWh"
          icon={<Radio size={20} />} color="#0284c7"
          sub={`Total: ${totalConsumed.toFixed(1)} kWh`}
        />
        <KpiCard
          label="Available Surplus" value={surplus.toFixed(2)} unit="kWh"
          icon={<Battery size={20} />} color="#16a34a"
          sub={`Self-sufficiency: ${selfSufficiency}%`}
        />
        <KpiCard
          label="Active Offers" value={activeListings.length}
          icon={<Zap size={20} />} color="#0ea5e9"
          sub={`${ordersArr.length} total market orders`}
        />
        <KpiCard
          label="Completed Trades" value={settlementSummary?.completedTradesCount ?? 0}
          icon={<CheckCircle size={20} />} color="#16a34a"
          sub={`${Number(settlementSummary?.totalEnergyKwh ?? 0).toFixed(1)} kWh settled`}
        />
        <KpiCard
          label="Total Revenue" value={`₹${totalEarned.toFixed(2)}`}
          icon={<DollarSign size={20} />} color="#1976D2"
          sub="Settled energy sales"
        />
      </div>

      {/* ── Main Real-Time Chart Row (Generation/Consumption Stream + Energy Balance) ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px', marginBottom: '24px' }}>
        {/* Live Telemetry Time-Series */}
        <div className="card" style={{ gridColumn: 'span 2', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '1rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Activity size={18} color="#1976D2" /> Real-Time Energy Telemetry Stream
              </div>
              <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                Generation vs Consumption &amp; Net Surplus (kWh) — auto-polls backend every {pollMs > 0 ? `${pollMs / 1000}s` : 'manual'}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              {[10, 20, 50].map(n => (
                <button key={n} onClick={() => setReadingWindow(n)}
                  style={{
                    fontSize: '0.72rem', padding: '4px 10px', borderRadius: '999px', cursor: 'pointer', fontWeight: 600,
                    border: `1px solid ${readingWindow === n ? '#1976D2' : '#cbd5e1'}`,
                    background: readingWindow === n ? '#1976D2' : '#fff',
                    color: readingWindow === n ? '#fff' : '#475569',
                  }}>
                  Last {n}
                </button>
              ))}
            </div>
          </div>

          {telChartData.length === 0 ? (
            <div style={{ height: 260, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', borderRadius: '12px', border: '1px dashed #bfdbfe', padding: '24px', textAlign: 'center' }}>
              <Activity size={36} color="#1976D2" style={{ opacity: 0.4, marginBottom: '10px' }} />
              <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '4px' }}>No Telemetry Readings Recorded Yet</div>
              <div style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '14px' }}>
                Click <strong>Stream Meter Data</strong> to simulate live smart-meter readings into PostgreSQL or submit a manual reading.
              </div>
              {!profileMissing && (
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button className="btn btn-primary btn-sm" onClick={() => setLiveMeterActive(true)}>
                    <Play size={13} /> Start Live Stream
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={() => setShowAddReading(true)}>
                    <Plus size={13} /> Add Reading
                  </button>
                </div>
              )}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <ComposedChart data={telChartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="pxGenFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1976D2" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#1976D2" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="pxConFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip content={<ChartTooltip suffix=" kWh" />} />
                <Legend wrapperStyle={{ fontSize: '0.78rem' }} />
                <Area type="monotone" dataKey="Generated" stroke="#1976D2" strokeWidth={2.5} fill="url(#pxGenFill)" />
                <Area type="monotone" dataKey="Consumed" stroke="#f59e0b" strokeWidth={2} fill="url(#pxConFill)" />
                <Line type="monotone" dataKey="Net" stroke="#16a34a" strokeWidth={2} dot={{ r: 3 }} strokeDasharray="4 3" />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Energy Allocation & Quick Actions */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '1rem', color: '#0f172a', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <TrendingUp size={18} color="#1976D2" /> Energy Split
            </div>
            <div style={{ fontSize: '0.76rem', color: '#64748b', marginBottom: '12px' }}>Self-consumption vs export surplus</div>

            {energyMixData.length === 0 ? (
              <div style={{ height: 170, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', borderRadius: '10px', color: '#94a3b8', fontSize: '0.82rem' }}>
                Awaiting telemetry readings
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={energyMixData} cx="50%" cy="50%" innerRadius={46} outerRadius={72} paddingAngle={4} dataKey="value" nameKey="name">
                    {energyMixData.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                  </Pie>
                  <Tooltip formatter={(v: any) => `${Number(v).toFixed(2)} kWh`} />
                  <Legend iconSize={9} wrapperStyle={{ fontSize: '0.75rem' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <Link to="/listings" className="btn btn-primary btn-sm" style={{ justifyContent: 'center' }}>
              <Zap size={14} /> Manage Energy Listings
            </Link>
            <Link to="/telemetry" className="btn btn-secondary btn-sm" style={{ justifyContent: 'center' }}>
              <Radio size={14} /> Full Telemetry History
            </Link>
          </div>
        </div>
      </div>

      {/* ── Secondary Analytics Row: Market Price Distribution + Settlement Revenue Trend ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px', marginBottom: '24px' }}>
        {/* Market Supply Price Buckets */}
        <div className="card">
          <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <BarChart2 size={17} color="#1976D2" /> Market Supply by Price Tier
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '14px' }}>Available kWh across open marketplace listings</div>
          {priceDistData.length === 0 ? (
            <div style={{ height: 190, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', borderRadius: '10px', color: '#94a3b8', fontSize: '0.82rem' }}>
              No open marketplace listings right now
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={190}>
              <BarChart data={priceDistData} margin={{ top: 5, right: 10, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="range" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip content={<ChartTooltip suffix=" kWh" />} />
                <Bar dataKey="kWh" fill="#1976D2" radius={[6, 6, 0, 0]} name="Available kWh" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Settlement Revenue Trend */}
        <div className="card">
          <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#0f172a', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <DollarSign size={17} color="#1976D2" /> Settlement Revenue &amp; Energy Sold
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '14px' }}>Completed trade payouts over time (₹)</div>
          {settlementTrend.length === 0 ? (
            <div style={{ height: 190, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', borderRadius: '10px', color: '#94a3b8', fontSize: '0.82rem' }}>
              Completed energy trades will plot here automatically
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={190}>
              <AreaChart data={settlementTrend} margin={{ top: 5, right: 10, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="pxRevFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="Amount" stroke="#1976D2" strokeWidth={2.5} fill="url(#pxRevFill)" name="Revenue (₹)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ── Recent Settlements Table ── */}
      {settlementsArr.length > 0 && (
        <div className="card mb-xl" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 22px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileText size={16} color="#1976D2" /> Recent Settlements
            </div>
            <Link to="/settlements" style={{ fontSize: '0.8rem', fontWeight: 600 }}>View all →</Link>
          </div>
          <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
            <table>
              <thead>
                <tr>
                  <th>Settlement ID</th>
                  <th>Energy (kWh)</th>
                  <th>Price / kWh</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {settlementsArr.slice(0, 6).map((s: any) => (
                  <tr key={s.id}>
                    <td className="table-mono">{s.id?.slice(0, 8)}…</td>
                    <td>{Number(s.energyKwh).toFixed(2)}</td>
                    <td>₹ {Number(s.pricePerKwh).toFixed(2)}</td>
                    <td style={{ fontWeight: 700, color: '#1976D2' }}>₹ {Number(s.totalAmount).toFixed(2)}</td>
                    <td><StatusBadge status={s.status} /></td>
                    <td className="text-muted">{new Date(s.createdAt).toLocaleDateString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Ledger Status Banner ── */}
      {verifyResult && (
        <div className="card" style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px',
          background: verifyResult.status === 'VALID' ? '#f0fdf4' : '#fef2f2',
          borderColor: verifyResult.status === 'VALID' ? '#86efac' : '#fca5a5',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <ShieldCheck size={22} color={verifyResult.status === 'VALID' ? '#16a34a' : '#dc2626'} />
            <div>
              <div style={{ fontWeight: 700, color: '#0f172a' }}>SHA-256 Ledger Integrity</div>
              <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                {verifyResult.checkedCount} entries verified · Tamper-evident hash chain
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <StatusBadge status={verifyResult.status} />
            <Link to="/ledger" className="btn btn-secondary btn-sm">Inspect Ledger</Link>
          </div>
        </div>
      )}

      {/* ── Quick Add Telemetry Modal ── */}
      {showAddReading && (
        <div className="modal-overlay" onClick={() => setShowAddReading(false)}>
          <div className="modal card fade-in" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-lg">
              <h3 style={{ color: '#0f172a' }}>Submit Telemetry Reading</h3>
              <button className="btn btn-icon btn-secondary" onClick={() => setShowAddReading(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSubmit(d => ingestMutation.mutate(d, { onSuccess: () => { reset(); setShowAddReading(false) } }))}>
              <div className="form-group">
                <label className="form-label">Energy Generated (kWh)</label>
                <input type="number" step="0.01" className={`form-input ${errors.generatedKwh ? 'error' : ''}`} {...register('generatedKwh')} />
                {errors.generatedKwh && <span className="form-error">{errors.generatedKwh.message}</span>}
              </div>
              <div className="form-group">
                <label className="form-label">Energy Consumed (kWh)</label>
                <input type="number" step="0.01" className={`form-input ${errors.consumedKwh ? 'error' : ''}`} {...register('consumedKwh')} />
                {errors.consumedKwh && <span className="form-error">{errors.consumedKwh.message}</span>}
              </div>
              <div className="form-group">
                <label className="form-label">Source</label>
                <select className="form-input" {...register('source')}>
                  <option value="METER">Smart Meter (METER)</option>
                  <option value="SIMULATED">Simulator (SIMULATED)</option>
                </select>
              </div>
              {ingestMutation.isError && <ErrorMessage message="Failed to save reading. Ensure your Prosumer Profile is configured." />}
              <div className="flex gap-md mt-md">
                <button type="button" className="btn btn-secondary w-full" onClick={() => setShowAddReading(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary w-full" disabled={ingestMutation.isPending} style={{ justifyContent: 'center' }}>
                  {ingestMutation.isPending ? 'Saving…' : 'Save Reading'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{`
        @keyframes px-pulse {
          0%   { box-shadow: 0 0 0 0 rgba(22,163,74,0.5); }
          70%  { box-shadow: 0 0 0 7px rgba(22,163,74,0); }
          100% { box-shadow: 0 0 0 0 rgba(22,163,74,0); }
        }
        @media (max-width: 900px) {
          .card[style*="span 2"] { grid-column: span 1 !important; }
        }
      `}</style>
    </div>
  )
}
