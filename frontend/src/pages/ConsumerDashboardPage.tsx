import { useState, useEffect, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { marketApi, settlementApi } from '../api'
import { LoadingSpinner, ErrorMessage, StatusBadge } from '../components/common'
import {
  ShoppingBag, Zap, FileText, TrendingUp, DollarSign,
  Plus, X, RefreshCw, Activity, CheckCircle,
  HelpCircle, ChevronDown, ChevronUp, Info, ArrowDownRight,
} from 'lucide-react'
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend, ReferenceLine,
} from 'recharts'

function KpiCard({ label, value, unit, sub, icon, color = '#1976D2', badge }: {
  label: string; value: string | number; unit?: string; sub?: string
  icon: React.ReactNode; color?: string; badge?: string
}) {
  return (
    <div style={{
      background: '#ffffff', borderRadius: '14px', padding: '18px 20px',
      border: '1px solid #e2e8f0', boxShadow: '0 2px 10px rgba(25, 118, 210, 0.06)',
      position: 'relative', overflow: 'hidden',
    }}>
      <div style={{ position: 'absolute', right: -6, top: -6, opacity: 0.05, transform: 'scale(3.2)', color }}>{icon}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ background: `${color}15`, borderRadius: '10px', padding: '9px', display: 'flex', color }}>{icon}</div>
        {badge && (
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: '3px',
            fontSize: '0.7rem', fontWeight: 700, color: '#16a34a',
            background: '#f0fdf4', padding: '3px 9px', borderRadius: '999px',
          }}>
            <ArrowDownRight size={11} /> {badge}
          </span>
        )}
      </div>
      <div style={{ marginTop: '14px' }}>
        <div style={{ fontSize: '0.73rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
        <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#0f172a', marginTop: '4px', lineHeight: 1.1 }}>
          {value}{unit && <span style={{ fontSize: '0.9rem', fontWeight: 500, color: '#64748b', marginLeft: '4px' }}>{unit}</span>}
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
        animation: active ? 'cpulse 1.5s ease-out infinite' : 'none',
        display: 'inline-block',
      }} />
      {active ? 'LIVE' : 'PAUSED'}
    </span>
  )
}

const CT = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background: '#0f172a', color: '#fff', borderRadius: '10px', padding: '10px 14px', fontSize: '0.78rem' }}>
      <div style={{ color: '#93c5fd', fontWeight: 600, marginBottom: '4px' }}>{label}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} style={{ color: p.color || '#fff', marginTop: '2px' }}>
          {p.name}: <strong>{typeof p.value === 'number' ? p.value.toFixed(2) : p.value}</strong>
        </div>
      ))}
    </div>
  )
}

const ORDER_SCHEMA = z.object({
  requestedEnergyKwh: z.coerce.number().positive('Must be > 0'),
  maximumPricePerKwh: z.coerce.number().positive('Must be > 0'),
})
type OrderForm = z.infer<typeof ORDER_SCHEMA>

export default function ConsumerDashboardPage() {
  const [pollMs, setPollMs] = useState<number>(10_000)
  const [showGuide, setShowGuide] = useState(false)
  const [showOrderForm, setShowOrderForm] = useState(false)
  const [matchResult, setMatchResult] = useState<any>(null)
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'OPEN' | 'MATCHED' | 'CANCELLED'>('ALL')
  const [maxPriceFilter, setMaxPriceFilter] = useState<string>('')
  const [marketFeed, setMarketFeed] = useState<{ t: string; minPrice: number; avgPrice: number; openKwh: number }[]>([])

  const qc = useQueryClient()

  const { data: listings, isLoading, refetch: refetchListings } = useQuery({
    queryKey: ['consumer-listings'],
    queryFn: () => marketApi.getListings({ page: 0, size: 50 }),
    refetchInterval: pollMs > 0 ? pollMs : false,
  })
  const { data: orders, refetch: refetchOrders } = useQuery({
    queryKey: ['consumer-orders'],
    queryFn: () => marketApi.getOrders({ page: 0, size: 50 }),
    refetchInterval: pollMs > 0 ? pollMs : false,
  })
  const { data: settlementSummary } = useQuery({
    queryKey: ['settlement-summary'],
    queryFn: settlementApi.getSummary,
    refetchInterval: pollMs > 0 ? Math.max(pollMs, 15_000) : false,
  })
  const { data: settlements } = useQuery({
    queryKey: ['settlements-recent'],
    queryFn: () => settlementApi.getSettlements({ page: 0, size: 20 }),
    refetchInterval: pollMs > 0 ? Math.max(pollMs, 15_000) : false,
  })

  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm<OrderForm>({
    resolver: zodResolver(ORDER_SCHEMA),
  })

  const createMut = useMutation({
    mutationFn: marketApi.createOrder,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['consumer-orders'] }); reset(); setShowOrderForm(false) },
  })
  const matchMut = useMutation({
    mutationFn: marketApi.matchOrder,
    onSuccess: (data) => {
      setMatchResult(data)
      qc.invalidateQueries({ queryKey: ['consumer-orders'] })
      qc.invalidateQueries({ queryKey: ['consumer-listings'] })
      qc.invalidateQueries({ queryKey: ['settlements-recent'] })
      qc.invalidateQueries({ queryKey: ['settlement-summary'] })
    },
  })
  const cancelMut = useMutation({
    mutationFn: marketApi.cancelOrder,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['consumer-orders'] }),
  })

  // Derived real market arrays
  const listArr: any[] = Array.isArray(listings) ? listings : listings?.content ?? []
  const ordersArr: any[] = Array.isArray(orders) ? orders : orders?.content ?? []
  const settlementsArr: any[] = settlements?.content ?? []

  // Exact backend enum statuses: OPEN | PARTIALLY_MATCHED | MATCHED | COMPLETED | CANCELLED
  const openListings = useMemo(
    () => listArr.filter((l: any) => ['OPEN', 'PARTIALLY_MATCHED'].includes(l.status)),
    [listArr]
  )

  const totalOpenKwh = openListings.reduce((sum, l: any) => sum + Number(l.availableAmountKwh ?? 0), 0)
  const minPrice = openListings.length > 0 ? Math.min(...openListings.map((l: any) => Number(l.pricePerKwh))) : 0
  const avgPrice = openListings.length > 0
    ? openListings.reduce((s: number, l: any) => s + Number(l.pricePerKwh), 0) / openListings.length
    : 0
  const myActiveOrders = ordersArr.filter((o: any) => ['OPEN', 'PARTIALLY_MATCHED'].includes(o.status))

  // Record REAL polled market snapshots over time (no random fake data)
  useEffect(() => {
    if (!listings) return
    const now = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    setMarketFeed(prev => [
      ...prev.slice(-19),
      {
        t: now,
        minPrice: Number(minPrice.toFixed(2)),
        avgPrice: Number(avgPrice.toFixed(2)),
        openKwh: Number(totalOpenKwh.toFixed(2)),
      },
    ])
  }, [listings, minPrice, avgPrice, totalOpenKwh])

  // Supply Depth Curve (cumulative available kWh sorted lowest -> highest price)
  const supplyCurveData = useMemo(() => {
    const sorted = [...openListings].sort((a, b) => Number(a.pricePerKwh) - Number(b.pricePerKwh))
    let cumulative = 0
    return sorted.map((l: any, idx: number) => {
      const qty = Number(l.availableAmountKwh ?? 0)
      cumulative += qty
      return {
        label: `₹${Number(l.pricePerKwh).toFixed(2)} (#${idx + 1})`,
        price: Number(Number(l.pricePerKwh).toFixed(2)),
        offerKwh: Number(qty.toFixed(2)),
        cumulativeKwh: Number(cumulative.toFixed(2)),
      }
    })
  }, [openListings])

  // Order status breakdown for pie
  const statusMap: Record<string, number> = {}
  ordersArr.forEach((o: any) => { statusMap[o.status] = (statusMap[o.status] || 0) + 1 })
  const pieDat = Object.entries(statusMap).map(([name, value]) => ({ name, value }))
  const PIE_COLORS = ['#1976D2', '#16a34a', '#0ea5e9', '#94a3b8', '#f59e0b']

  // Settlement trend (chronological)
  const settleTrend = useMemo(() => [...settlementsArr].reverse().slice(-10).map((s: any) => ({
    day: new Date(s.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
    kWh: Number(Number(s.energyKwh ?? 0).toFixed(2)),
    Amount: Number(Number(s.totalAmount ?? 0).toFixed(2)),
  })), [settlementsArr])

  // Filters
  const visibleListings = maxPriceFilter
    ? openListings.filter((l: any) => Number(l.pricePerKwh) <= Number(maxPriceFilter))
    : openListings
  const filteredOrders = filterStatus === 'ALL'
    ? ordersArr
    : ordersArr.filter((o: any) => o.status.includes(filterStatus))

  const openOrderForListing = (l: any) => {
    setValue('requestedEnergyKwh', Number(Number(l.availableAmountKwh ?? 1).toFixed(2)))
    setValue('maximumPricePerKwh', Number(Number(l.pricePerKwh).toFixed(2)))
    setShowOrderForm(true)
  }

  if (isLoading) return <LoadingSpinner />

  return (
    <div className="fade-in" style={{ maxWidth: '1240px' }}>
      {/* ── Header ── */}
      <div className="page-header" style={{ marginBottom: '20px' }}>
        <div className="page-title">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, color: '#0f172a' }}>Consumer Market Dashboard</h2>
            <LiveDot active={pollMs > 0} />
          </div>
          <p style={{ marginTop: '4px' }}>Live P2P supply curve, real-time order matching &amp; purchase settlements</p>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <select
            value={pollMs}
            onChange={e => setPollMs(Number(e.target.value))}
            aria-label="Market refresh interval"
            style={{
              padding: '7px 12px', borderRadius: '10px', border: '1px solid #bfdbfe',
              background: '#fff', color: '#1e3a8a', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer',
            }}
          >
            <option value={5000}>Auto: 5s</option>
            <option value={10000}>Auto: 10s</option>
            <option value={30000}>Auto: 30s</option>
            <option value={0}>Auto: Paused</option>
          </select>

          <button className="btn btn-secondary btn-sm" onClick={() => { refetchListings(); refetchOrders() }}>
            <RefreshCw size={14} /> Refresh
          </button>

          <button className="btn btn-secondary btn-sm" onClick={() => setShowGuide(g => !g)}>
            <HelpCircle size={14} /> Guide {showGuide ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>

          <button className="btn btn-primary btn-sm" onClick={() => setShowOrderForm(true)}>
            <Plus size={15} /> Place Order
          </button>
        </div>
      </div>

      {/* ── How-To Guide (Preserved) ── */}
      {showGuide && (
        <div className="card mb-xl fade-in" style={{ borderLeft: '4px solid #1976D2', background: '#f0f7ff' }}>
          <h3 style={{ color: '#1976D2', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <HelpCircle size={18} /> Consumer Guide — How to Buy Clean Energy
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
            {[
              { step: '1', title: 'Inspect Live Supply', desc: 'Compare open listings and use the supply curve to find the lowest ₹/kWh offers.' },
              { step: '2', title: 'Place Purchase Order', desc: 'Click "Buy" on any listing or "Place Order" with your kWh amount and max price.' },
              { step: '3', title: 'Run FIFO Matcher', desc: 'Click "Match" on open orders to settle against lowest-priced prosumers automatically.' },
              { step: '4', title: 'Verify Settlement & Ledger', desc: 'Every matched trade generates an immutable SHA-256 hash-chain ledger record.' },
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
        <KpiCard label="Open Listings" value={openListings.length} unit="offers" icon={<Zap size={20} />} color="#1976D2" sub={`${totalOpenKwh.toFixed(1)} kWh available`} />
        <KpiCard label="Best Rate / kWh" value={minPrice ? `₹${minPrice.toFixed(2)}` : '—'} icon={<TrendingUp size={20} />} color="#16a34a" sub="Lowest open offer" badge={minPrice ? 'Lowest' : undefined} />
        <KpiCard label="Market Avg / kWh" value={avgPrice ? `₹${avgPrice.toFixed(2)}` : '—'} icon={<Activity size={20} />} color="#0ea5e9" sub="Across open offers" />
        <KpiCard label="Active Orders" value={myActiveOrders.length} icon={<ShoppingBag size={20} />} color="#1976D2" sub={`${ordersArr.length} total orders`} />
        <KpiCard label="Energy Purchased" value={Number(settlementSummary?.totalEnergyKwh ?? 0).toFixed(1)} unit="kWh" icon={<CheckCircle size={20} />} color="#16a34a" sub={`${settlementSummary?.completedTradesCount ?? 0} settled trades`} />
        <KpiCard label="Total Spent" value={`₹${Number(settlementSummary?.totalSettlementAmount ?? 0).toFixed(2)}`} icon={<DollarSign size={20} />} color="#0284c7" sub="Completed settlements" />
      </div>

      {/* ── Live Charts Row 1: Market Price Feed + Supply Depth Curve ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px', marginBottom: '24px' }}>
        {/* Live Market Supply & Price Poll History */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.96rem', color: '#0f172a' }}>Live Market Price &amp; Supply Feed</div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Real polled snapshots of min &amp; avg listing price (₹/kWh)</div>
            </div>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#1976D2', background: '#E3F2FD', padding: '4px 10px', borderRadius: '999px' }}>
              Best: ₹{minPrice.toFixed(2)}
            </span>
          </div>
          {marketFeed.length === 0 ? (
            <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>Waiting for first market poll…</div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={marketFeed} margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="t" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip content={<CT />} />
                <Legend wrapperStyle={{ fontSize: '0.75rem' }} />
                {avgPrice > 0 && <ReferenceLine y={avgPrice} stroke="#94a3b8" strokeDasharray="4 4" />}
                <Line type="monotone" dataKey="minPrice" stroke="#16a34a" strokeWidth={2.5} dot={{ r: 3 }} name="Best Price (₹)" />
                <Line type="monotone" dataKey="avgPrice" stroke="#1976D2" strokeWidth={2} dot={{ r: 2 }} name="Avg Price (₹)" />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Supply Depth Curve */}
        <div className="card">
          <div style={{ fontWeight: 700, fontSize: '0.96rem', color: '#0f172a', marginBottom: '4px' }}>Marketplace Supply Depth Curve</div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '12px' }}>Cumulative kWh available sorted from cheapest to highest offer</div>
          {supplyCurveData.length === 0 ? (
            <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', borderRadius: '10px', color: '#94a3b8', fontSize: '0.82rem' }}>
              No open offers to plot depth curve
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={supplyCurveData} margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="pxDepthFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1976D2" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#1976D2" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip content={<CT />} />
                <Area type="stepAfter" dataKey="cumulativeKwh" stroke="#1976D2" strokeWidth={2.5} fill="url(#pxDepthFill)" name="Cumulative kWh" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ── Charts Row 2: Order Status Breakdown + Spend History ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', marginBottom: '24px' }}>
        <div className="card">
          <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0f172a', marginBottom: '12px' }}>Order Status Distribution</div>
          {pieDat.length === 0 ? (
            <div style={{ height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', borderRadius: '10px', color: '#94a3b8', fontSize: '0.82rem' }}>
              No purchase orders yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie data={pieDat} cx="50%" cy="50%" innerRadius={42} outerRadius={68} paddingAngle={4} dataKey="value" nameKey="name">
                  {pieDat.map((_, idx) => <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend iconSize={9} wrapperStyle={{ fontSize: '0.74rem' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card">
          <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0f172a', marginBottom: '12px' }}>Purchase Spend &amp; kWh History</div>
          {settleTrend.length === 0 ? (
            <div style={{ height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', borderRadius: '10px', color: '#94a3b8', fontSize: '0.82rem' }}>
              Matched &amp; settled trades will graph here
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={settleTrend} margin={{ top: 5, right: 10, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip content={<CT />} />
                <Legend wrapperStyle={{ fontSize: '0.74rem' }} />
                <Bar dataKey="Amount" fill="#1976D2" radius={[5, 5, 0, 0]} name="Spent (₹)" />
                <Bar dataKey="kWh" fill="#0ea5e9" radius={[5, 5, 0, 0]} name="Energy (kWh)" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ── Match Result Banner ── */}
      {matchResult && (
        <div className="card mb-lg fade-in" style={{ background: '#E3F2FD', borderColor: '#90caf9' }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-sm">
              <CheckCircle size={18} color="#1976D2" />
              <strong>Match Result:</strong>
              <StatusBadge status={matchResult.matchingStatus} />
              <span style={{ fontSize: '0.84rem', color: '#1e3a8a' }}>{matchResult.matches?.length ?? 0} transaction(s) created</span>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => setMatchResult(null)}><X size={14} /></button>
          </div>
          {matchResult.matches?.map((m: any) => (
            <div key={m.transactionId} style={{ marginTop: '8px', fontSize: '0.82rem', color: '#334155', borderTop: '1px solid #bfdbfe', paddingTop: '8px' }}>
              {Number(m.energyKwh).toFixed(2)} kWh @ ₹{Number(m.pricePerKwh).toFixed(2)} = <strong style={{ color: '#1976D2' }}>₹{Number(m.totalAmount).toFixed(2)}</strong>
            </div>
          ))}
        </div>
      )}

      {/* ── Available Listings Table ── */}
      <div className="card mb-xl" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 22px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Zap size={16} color="#1976D2" /> Available Energy Listings
            <span style={{ fontSize: '0.72rem', background: '#E3F2FD', color: '#1976D2', padding: '2px 9px', borderRadius: '999px', fontWeight: 700 }}>
              {visibleListings.length}
            </span>
          </div>
          <input
            type="number"
            step="0.5"
            min="0"
            placeholder="Filter max ₹/kWh…"
            value={maxPriceFilter}
            onChange={e => setMaxPriceFilter(e.target.value)}
            className="form-input"
            style={{ width: '180px', padding: '6px 12px', fontSize: '0.8rem' }}
          />
        </div>
        {visibleListings.length === 0 ? (
          <div style={{ padding: '32px', textAlign: 'center', color: '#94a3b8' }}>No listings match this price filter.</div>
        ) : (
          <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
            <table>
              <thead>
                <tr>
                  <th>Listing ID</th>
                  <th>Available kWh</th>
                  <th>Price / kWh</th>
                  <th>vs Best</th>
                  <th>Status</th>
                  <th>Listed On</th>
                  <th>Quick Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleListings.map((l: any) => {
                  const p = Number(l.pricePerKwh)
                  const diff = minPrice > 0 ? ((p - minPrice) / minPrice) * 100 : 0
                  return (
                    <tr key={l.id}>
                      <td className="table-mono">{l.id?.slice(0, 8)}…</td>
                      <td style={{ color: '#1976D2', fontWeight: 700 }}>{Number(l.availableAmountKwh ?? 0).toFixed(2)}</td>
                      <td style={{ fontWeight: 600 }}>₹ {p.toFixed(2)}</td>
                      <td>
                        <span style={{
                          fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px',
                          background: diff === 0 ? '#f0fdf4' : '#E3F2FD',
                          color: diff === 0 ? '#16a34a' : '#1976D2',
                        }}>
                          {diff === 0 ? '★ Best' : `+${diff.toFixed(0)}%`}
                        </span>
                      </td>
                      <td><StatusBadge status={l.status} /></td>
                      <td className="text-muted">{new Date(l.createdAt).toLocaleDateString('en-IN')}</td>
                      <td>
                        <button className="btn btn-primary btn-sm" onClick={() => openOrderForListing(l)}>
                          Buy
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── My Purchase Orders ── */}
      <div className="card mb-xl" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 22px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShoppingBag size={16} color="#1976D2" /> My Purchase Orders
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            {(['ALL', 'OPEN', 'MATCHED', 'CANCELLED'] as const).map(s => (
              <button key={s} onClick={() => setFilterStatus(s)}
                style={{
                  fontSize: '0.72rem', padding: '4px 10px', borderRadius: '999px', cursor: 'pointer', fontWeight: 600,
                  border: `1px solid ${filterStatus === s ? '#1976D2' : '#cbd5e1'}`,
                  background: filterStatus === s ? '#1976D2' : '#fff',
                  color: filterStatus === s ? '#fff' : '#475569',
                }}>
                {s}
              </button>
            ))}
          </div>
        </div>
        {filteredOrders.length === 0 ? (
          <div style={{ padding: '32px', textAlign: 'center', color: '#94a3b8' }}>No purchase orders matching filter.</div>
        ) : (
          <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
            <table>
              <thead>
                <tr>
                  <th>ID</th><th>Requested kWh</th><th>Remaining kWh</th><th>Max Price</th><th>Status</th><th>Created</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((o: any) => (
                  <tr key={o.id}>
                    <td className="table-mono">{o.id?.slice(0, 8)}…</td>
                    <td>{Number(o.requestedEnergyKwh).toFixed(2)}</td>
                    <td className="text-warn" style={{ fontWeight: 600 }}>{Number(o.remainingEnergyKwh).toFixed(2)}</td>
                    <td>₹ {Number(o.maximumPricePerKwh).toFixed(2)}</td>
                    <td><StatusBadge status={o.status} /></td>
                    <td className="text-muted">{new Date(o.createdAt).toLocaleDateString('en-IN')}</td>
                    <td style={{ display: 'flex', gap: '6px' }}>
                      {['OPEN', 'PARTIALLY_MATCHED'].includes(o.status) && (
                        <>
                          <button className="btn btn-primary btn-sm" onClick={() => matchMut.mutate(o.id)} disabled={matchMut.isPending}>
                            <Zap size={12} /> Match
                          </button>
                          <button className="btn btn-danger btn-sm" onClick={() => cancelMut.mutate(o.id)} disabled={cancelMut.isPending}>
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
        )}
      </div>

      {/* ── Recent Settlements ── */}
      {settlementsArr.length > 0 && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 22px', borderBottom: '1px solid #e2e8f0', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={16} color="#1976D2" /> Recent Settlements
          </div>
          <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
            <table>
              <thead>
                <tr><th>ID</th><th>Energy kWh</th><th>Price / kWh</th><th>Total Amount</th><th>Status</th><th>Date</th></tr>
              </thead>
              <tbody>
                {settlementsArr.map((s: any) => (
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

      {/* ── Place Order Modal ── */}
      {showOrderForm && (
        <div className="modal-overlay" onClick={() => setShowOrderForm(false)}>
          <div className="modal card fade-in" onClick={e => e.stopPropagation()} style={{ maxWidth: '420px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h3 style={{ margin: 0, color: '#0f172a' }}>Place Purchase Order</h3>
                <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
                  Current best price: ₹{minPrice ? minPrice.toFixed(2) : '—'} / kWh
                </div>
              </div>
              <button className="btn btn-icon btn-secondary" onClick={() => setShowOrderForm(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSubmit(d => createMut.mutate(d))}>
              <div className="form-group">
                <label className="form-label">Energy Required (kWh)</label>
                <input type="number" step="0.01" className={`form-input ${errors.requestedEnergyKwh ? 'error' : ''}`} placeholder="e.g. 5.0" {...register('requestedEnergyKwh')} />
                {errors.requestedEnergyKwh && <span className="form-error">{errors.requestedEnergyKwh.message}</span>}
              </div>
              <div className="form-group">
                <label className="form-label">Maximum Price / kWh (₹)</label>
                <input type="number" step="0.01" className={`form-input ${errors.maximumPricePerKwh ? 'error' : ''}`} placeholder="e.g. 6.00" {...register('maximumPricePerKwh')} />
                {errors.maximumPricePerKwh && <span className="form-error">{errors.maximumPricePerKwh.message}</span>}
                <span className="form-hint"><Info size={12} style={{ display: 'inline', marginRight: '4px' }} />Matches listings at or below this rate</span>
              </div>
              {createMut.isError && <ErrorMessage message="Failed to place order. Please try again." />}
              <div className="flex gap-md mt-md">
                <button type="button" className="btn btn-secondary w-full" onClick={() => setShowOrderForm(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary w-full" disabled={createMut.isPending} style={{ justifyContent: 'center' }}>
                  {createMut.isPending ? 'Placing…' : 'Place Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{`
        @keyframes cpulse {
          0%   { box-shadow: 0 0 0 0 rgba(22,163,74,0.5); }
          70%  { box-shadow: 0 0 0 7px rgba(22,163,74,0); }
          100% { box-shadow: 0 0 0 0 rgba(22,163,74,0); }
        }
      `}</style>
    </div>
  )
}
