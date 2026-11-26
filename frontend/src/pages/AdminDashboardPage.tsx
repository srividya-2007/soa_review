import { useState, useEffect, useCallback, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { marketApi, settlementApi, authApi, prosumerApi } from '../api'
import { LoadingSpinner, StatusBadge } from '../components/common'
import {
  Shield, Zap, FileText, BookOpen, Users, Activity,
  TrendingUp, CheckCircle, XCircle, RefreshCw, Lock, Key,
  ArrowUpRight, Database, Server, Terminal, ChevronDown, ChevronUp,
  HelpCircle, Search,
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, LineChart, Line, PieChart, Pie, Cell, Legend,
} from 'recharts'

// ─── Stat Card ────────────────────────────────────────────────────────────────
function StatCard({ label, value, sub, icon, color = '#1976D2', trend }: {
  label: string; value: string | number; sub?: string; icon: React.ReactNode; color?: string; trend?: string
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
        {trend && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.7rem', fontWeight: 700, color: '#16a34a', background: '#f0fdf4', padding: '3px 9px', borderRadius: '999px' }}>
            <ArrowUpRight size={11} /> {trend}
          </span>
        )}
      </div>
      <div style={{ marginTop: '14px' }}>
        <div style={{ fontSize: '0.73rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
        <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#0f172a', marginTop: '4px', lineHeight: 1.1 }}>{value}</div>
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
        animation: active ? 'apulse 1.5s ease-out infinite' : 'none',
        display: 'inline-block',
      }} />
      {active ? 'LIVE MONITOR' : 'PAUSED'}
    </span>
  )
}

// ─── JWT Validator (Security & Testing) ──────────────────────────────────────
function JwtValidator() {
  const [token, setToken] = useState('')
  const [result, setResult] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  const validate = async () => {
    if (!token.trim()) return
    setLoading(true)
    try {
      const data = await authApi.validateToken(token.trim())
      setResult(data)
    } catch (e: any) {
      setResult({ valid: false, error: e?.response?.data?.error || 'Request failed' })
    } finally {
      setLoading(false)
    }
  }

  const timeLeftMin = result?.expiresAt ? Math.round((new Date(result.expiresAt).getTime() - Date.now()) / 60000) : null

  return (
    <div>
      <div className="form-group">
        <label className="form-label">Paste JWT Access Token</label>
        <textarea value={token} onChange={e => { setToken(e.target.value); setResult(null) }}
          placeholder="eyJhbGciOiJIUzM4NCJ9.eyJzdWIiOiI..."
          rows={3} className="form-input" style={{ fontFamily: 'monospace', fontSize: '0.74rem', resize: 'vertical' }} />
        <span className="form-hint">DevTools → Application → Local Storage → <code>prosumex-auth</code> → state.accessToken (signing secret stays server-side)</span>
      </div>
      <button className="btn btn-primary" onClick={validate} disabled={loading || !token.trim()} style={{ background: '#1976D2' }}>
        {loading
          ? <><RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> Validating…</>
          : <><Shield size={14} /> Validate Token</>}
      </button>

      {result && (
        <div style={{ marginTop: '18px', padding: '16px', borderRadius: '12px', background: result.valid ? '#f0fdf4' : '#fef2f2', border: `1px solid ${result.valid ? '#86efac' : '#fca5a5'}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, marginBottom: '12px', color: result.valid ? '#15803d' : '#dc2626' }}>
            {result.valid ? <CheckCircle size={18} /> : <XCircle size={18} />}
            {result.valid ? 'Token is Valid' : `Token is Invalid — ${result.error}`}
          </div>
          {result.userId && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px' }}>
              {[
                { label: 'User ID', value: result.userId, mono: true },
                { label: 'Email', value: result.email },
                { label: 'Role', value: result.role, badge: true },
                { label: 'Issued At', value: result.issuedAt ? new Date(result.issuedAt).toLocaleString() : null },
                { label: 'Expires At', value: result.expiresAt ? new Date(result.expiresAt).toLocaleString() : null },
                { label: 'Time Remaining', value: timeLeftMin !== null ? (timeLeftMin > 0 ? `${timeLeftMin} min` : 'Expired') : null },
              ].filter(r => r.value).map(row => (
                <div key={row.label} style={{ background: '#fff', borderRadius: '8px', padding: '10px 12px', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>{row.label}</div>
                  <div style={{ fontFamily: row.mono ? 'monospace' : 'inherit', fontSize: row.mono ? '0.72rem' : '0.82rem', fontWeight: 600, color: '#0f172a', marginTop: '3px', wordBreak: 'break-all' }}>
                    {row.value}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

const CT = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background: '#0f172a', color: '#fff', borderRadius: '10px', padding: '10px 14px', fontSize: '0.78rem' }}>
      <div style={{ color: '#93c5fd', fontWeight: 600, marginBottom: '4px' }}>{label}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} style={{ color: p.color || '#fff', marginTop: '2px' }}>
          {p.name}: <strong>{p.value}</strong>
        </div>
      ))}
    </div>
  )
}

interface ProbeSnapshot {
  t: string
  AuthMs: number
  MarketMs: number
  SettlementMs: number
  ProsumerMs: number
}

interface ServiceStatus {
  up: boolean | null
  latencyMs: number | null
  detail: string
}

export default function AdminDashboardPage() {
  const [pollMs, setPollMs] = useState<number>(10_000)
  const [guideOpen, setGuideOpen] = useState(false)
  const [howtoOpen, setHowtoOpen] = useState(false)
  const [userSearch, setUserSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'PROSUMER' | 'CONSUMER' | 'ADMIN'>('ALL')

  const [latencyHistory, setLatencyHistory] = useState<ProbeSnapshot[]>([])
  const [probing, setProbing] = useState(false)
  const [serviceHealth, setServiceHealth] = useState<Record<string, ServiceStatus>>({
    auth: { up: null, latencyMs: null, detail: 'Through Gateway → /api/auth/admin/stats' },
    prosumer: { up: null, latencyMs: null, detail: 'Through Gateway → /api/prosumer/profile/me' },
    market: { up: null, latencyMs: null, detail: 'Through Gateway → /api/market/listings' },
    settlement: { up: null, latencyMs: null, detail: 'Through Gateway → /api/settlement/verify' },
  })

  const { data: listings } = useQuery({
    queryKey: ['listings'],
    queryFn: () => marketApi.getListings({ page: 0, size: 100 }),
    refetchInterval: pollMs > 0 ? pollMs : false,
  })
  const { data: ledger } = useQuery({
    queryKey: ['ledger'],
    queryFn: () => settlementApi.getLedger({ page: 0, size: 20 }),
    refetchInterval: pollMs > 0 ? pollMs : false,
  })
  const { data: users, isLoading: usersLoading, refetch: refetchUsers } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => authApi.adminGetUsers(),
    refetchInterval: pollMs > 0 ? Math.max(pollMs, 15_000) : false,
  })
  const { data: stats, refetch: refetchStats } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => authApi.adminGetStats(),
    refetchInterval: pollMs > 0 ? Math.max(pollMs, 15_000) : false,
  })
  const { data: settlSummary } = useQuery({
    queryKey: ['settlement-summary'],
    queryFn: () => settlementApi.getSummary(),
    refetchInterval: pollMs > 0 ? Math.max(pollMs, 15_000) : false,
  })
  const { data: verifyResult } = useQuery({
    queryKey: ['ledger-verify'],
    queryFn: settlementApi.verify,
    refetchInterval: 60_000,
  })

  // Real end-to-end Gateway -> Eureka -> Microservice latency probe
  const runHealthProbes = useCallback(async () => {
    setProbing(true)
    const timeOne = async (fn: () => Promise<any>, allow404 = false): Promise<ServiceStatus> => {
      const t0 = performance.now()
      try {
        await fn()
        return { up: true, latencyMs: Math.round(performance.now() - t0), detail: '200 OK via Gateway' }
      } catch (err: any) {
        const ms = Math.round(performance.now() - t0)
        const status = err?.response?.status
        if (allow404 && status === 404) {
          return { up: true, latencyMs: ms, detail: 'Service UP (no admin profile)' }
        }
        return { up: false, latencyMs: null, detail: status ? `HTTP ${status}` : 'Unreachable' }
      }
    }

    const [auth, prosumer, market, settlement] = await Promise.all([
      timeOne(() => authApi.adminGetStats()),
      timeOne(() => prosumerApi.getMyProfile(), true),
      timeOne(() => marketApi.getListings({ page: 0, size: 1 })),
      timeOne(() => settlementApi.verify()),
    ])

    setServiceHealth({ auth, prosumer, market, settlement })
    const now = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    setLatencyHistory(prev => [
      ...prev.slice(-19),
      {
        t: now,
        AuthMs: auth.latencyMs ?? 0,
        ProsumerMs: prosumer.latencyMs ?? 0,
        MarketMs: market.latencyMs ?? 0,
        SettlementMs: settlement.latencyMs ?? 0,
      },
    ])
    setProbing(false)
  }, [])

  useEffect(() => {
    runHealthProbes()
    if (pollMs <= 0) return
    const timer = setInterval(runHealthProbes, pollMs)
    return () => clearInterval(timer)
  }, [pollMs, runHealthProbes])

  const listingsArr: any[] = Array.isArray(listings) ? listings : listings?.content ?? []
  const ledgerArr: any[] = Array.isArray(ledger) ? ledger : ledger?.content ?? []
  const usersArr: any[] = Array.isArray(users) ? users : []

  const totalUsers = stats?.totalUsers ?? usersArr.length ?? 0
  const prosumers = stats?.totalProsumers ?? 0
  const consumers = stats?.totalConsumers ?? 0
  const admins = stats?.totalAdmins ?? 0

  const roleData = [
    { name: 'Prosumers', count: prosumers, fill: '#1976D2' },
    { name: 'Consumers', count: consumers, fill: '#16a34a' },
    { name: 'Admins', count: admins, fill: '#0284c7' },
  ]

  // Real user registration trend by date
  const regData = useMemo(() => {
    const counts: Record<string, number> = {}
    usersArr.forEach((u: any) => {
      if (u.createdAt) {
        const day = new Date(u.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })
        counts[day] = (counts[day] || 0) + 1
      }
    })
    return Object.entries(counts).slice(-7).map(([day, count]) => ({ day, count }))
  }, [usersArr])

  // Real marketplace listing breakdown
  const listingPie = useMemo(() => {
    const map: Record<string, number> = {}
    listingsArr.forEach((l: any) => { map[l.status] = (map[l.status] || 0) + 1 })
    return Object.entries(map).map(([name, value]) => ({ name, value }))
  }, [listingsArr])
  const PIE_COLORS = ['#1976D2', '#16a34a', '#0ea5e9', '#94a3b8']

  // Filtered users table
  const filteredUsers = useMemo(() => {
    return usersArr.filter((u: any) => {
      const matchRole = roleFilter === 'ALL' || u.role === roleFilter
      const q = userSearch.trim().toLowerCase()
      const matchQuery = !q || u.email?.toLowerCase().includes(q) || u.fullName?.toLowerCase().includes(q)
      return matchRole && matchQuery
    })
  }, [usersArr, roleFilter, userSearch])

  const roleBadge = (role: string) => {
    const style: Record<string, { bg: string; color: string }> = {
      ADMIN: { bg: '#fee2e2', color: '#dc2626' },
      PROSUMER: { bg: '#E3F2FD', color: '#1976D2' },
      CONSUMER: { bg: '#f0fdf4', color: '#16a34a' },
    }
    const s = style[role] ?? { bg: '#f1f5f9', color: '#475569' }
    return <span style={{ padding: '2px 10px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, background: s.bg, color: s.color }}>{role}</span>
  }

  return (
    <div className="fade-in" style={{ maxWidth: '1240px' }}>
      {/* ── Header ── */}
      <div className="page-header" style={{ marginBottom: '20px' }}>
        <div className="page-title">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, color: '#0f172a' }}>Admin System Oversight</h2>
            <LiveDot active={pollMs > 0} />
          </div>
          <p style={{ marginTop: '4px' }}>Live microservice gateway latency, user management, JWT security &amp; ledger analytics</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <select
            value={pollMs}
            onChange={e => setPollMs(Number(e.target.value))}
            aria-label="Monitor interval"
            style={{
              padding: '7px 12px', borderRadius: '10px', border: '1px solid #bfdbfe',
              background: '#fff', color: '#1e3a8a', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer',
            }}
          >
            <option value={5000}>Probe: 5s</option>
            <option value={10000}>Probe: 10s</option>
            <option value={30000}>Probe: 30s</option>
            <option value={0}>Probe: Paused</option>
          </select>

          <button className="btn btn-secondary btn-sm" onClick={() => { refetchUsers(); refetchStats(); runHealthProbes() }} disabled={probing}>
            <RefreshCw size={14} style={probing ? { animation: 'spin 1s linear infinite' } : undefined} /> Refresh &amp; Ping
          </button>
        </div>
      </div>

      {/* ── KPI Cards ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <StatCard icon={<Users size={20} />}       label="Total Users"       value={totalUsers} sub="All registered accounts" color="#1976D2" trend="Active" />
        <StatCard icon={<Zap size={20} />}         label="Prosumers"         value={prosumers}  sub="Energy producers"        color="#0ea5e9" />
        <StatCard icon={<TrendingUp size={20} />}  label="Consumers"         value={consumers}  sub="Energy buyers"           color="#16a34a" />
        <StatCard icon={<Shield size={20} />}      label="Admins"            value={admins}     sub="System admins"           color="#0284c7" />
        <StatCard icon={<Activity size={20} />}    label="Open Listings"     value={listingsArr.filter((l: any) => l.status === 'OPEN').length} sub={`${listingsArr.length} total listings`} color="#1976D2" />
        <StatCard icon={<FileText size={20} />}    label="Traded Energy"     value={`${Number(settlSummary?.totalEnergyKwh ?? 0).toFixed(1)} kWh`} sub={`${settlSummary?.completedTradesCount ?? 0} settled`} color="#16a34a" />
        <StatCard icon={<Database size={20} />}    label="Ledger Blocks"     value={verifyResult?.checkedCount ?? ledgerArr.length} sub={verifyResult?.status ?? 'Checking'} color="#1976D2" />
      </div>

      {/* ── Live Service Latency Stream + Role Donut ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px', marginBottom: '24px' }}>
        <div className="card" style={{ gridColumn: 'span 2', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '1rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Server size={17} color="#1976D2" /> Live Microservice Response Latency (Gateway → Eureka → Services)
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Measured real round-trip latency in milliseconds (ms)</div>
            </div>
            <LiveDot active={pollMs > 0} />
          </div>

          {latencyHistory.length === 0 ? (
            <div style={{ height: 210, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>Probing services via API Gateway…</div>
          ) : (
            <ResponsiveContainer width="100%" height={210}>
              <LineChart data={latencyHistory} margin={{ top: 6, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="t" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} unit="ms" />
                <Tooltip content={<CT />} />
                <Legend wrapperStyle={{ fontSize: '0.75rem' }} />
                <Line type="monotone" dataKey="AuthMs" stroke="#1976D2" strokeWidth={2} dot={{ r: 3 }} name="Auth (ms)" />
                <Line type="monotone" dataKey="MarketMs" stroke="#16a34a" strokeWidth={2} dot={{ r: 3 }} name="Market (ms)" />
                <Line type="monotone" dataKey="SettlementMs" stroke="#0ea5e9" strokeWidth={2} dot={{ r: 3 }} name="Settlement (ms)" />
                <Line type="monotone" dataKey="ProsumerMs" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} name="Prosumer (ms)" />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '1rem', color: '#0f172a', marginBottom: '4px' }}>User Role Distribution</div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '10px' }}>Accounts by authenticated role</div>
            <ResponsiveContainer width="100%" height={175}>
              <PieChart>
                <Pie data={roleData} cx="50%" cy="50%" innerRadius={46} outerRadius={70} paddingAngle={4} dataKey="count" nameKey="name">
                  {roleData.map((r, idx) => <Cell key={idx} fill={r.fill} />)}
                </Pie>
                <Tooltip />
                <Legend iconSize={9} wrapperStyle={{ fontSize: '0.74rem' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-around', paddingTop: '10px', borderTop: '1px solid #e2e8f0' }}>
            {roleData.map(r => (
              <div key={r.name} style={{ textAlign: 'center' }}>
                <div style={{ fontWeight: 800, fontSize: '1.15rem', color: r.fill }}>{r.count}</div>
                <div style={{ fontSize: '0.7rem', color: '#64748b' }}>{r.name}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Gateway Routed Service Health Grid ── */}
      <div className="card mb-xl">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ background: '#E3F2FD', borderRadius: '10px', padding: '8px', display: 'flex' }}>
              <Activity size={18} color="#1976D2" />
            </div>
            <div>
              <div style={{ fontWeight: 700, color: '#0f172a' }}>Service Health Monitor (via API Gateway)</div>
              <div style={{ fontSize: '0.76rem', color: '#64748b' }}>End-to-end health verified through Nginx → API Gateway (:8080) → Eureka</div>
            </div>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={runHealthProbes} disabled={probing}>
            {probing ? 'Probing…' : 'Ping All Now'}
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '12px' }}>
          {[
            { key: 'auth', title: 'Auth Service (:8081)', s: serviceHealth.auth },
            { key: 'prosumer', title: 'Prosumer Service (:8082 / :8092)', s: serviceHealth.prosumer },
            { key: 'market', title: 'Market Service (:8083)', s: serviceHealth.market },
            { key: 'settlement', title: 'Settlement Service (:8084)', s: serviceHealth.settlement },
          ].map(({ key, title, s }) => (
            <div key={key} style={{
              padding: '14px 16px',
              background: s.up === true ? '#f0fdf4' : s.up === false ? '#fef2f2' : '#f8fafc',
              border: `1px solid ${s.up === true ? '#86efac' : s.up === false ? '#fca5a5' : '#e2e8f0'}`,
              borderRadius: '12px',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.86rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {s.up === true && <CheckCircle size={15} color="#16a34a" />}
                  {s.up === false && <XCircle size={15} color="#dc2626" />}
                  {s.up === null && <RefreshCw size={15} color="#94a3b8" />}
                  {title}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#475569', marginTop: '3px' }}>{s.detail}</div>
              </div>
              {s.latencyMs !== null && (
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#16a34a', background: '#fff', padding: '3px 8px', borderRadius: '999px', border: '1px solid #bbf7d0' }}>
                  {s.latencyMs}ms
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ── Secondary Charts: Registrations + Market Breakdown + Ledger Status ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '20px', marginBottom: '24px' }}>
        <div className="card">
          <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0f172a', marginBottom: '12px' }}>User Registrations by Day</div>
          {regData.length === 0 ? (
            <div style={{ height: 170, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>No user timestamps</div>
          ) : (
            <ResponsiveContainer width="100%" height={170}>
              <BarChart data={regData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                <Tooltip content={<CT />} />
                <Bar dataKey="count" fill="#1976D2" radius={[6, 6, 0, 0]} name="Users" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card">
          <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0f172a', marginBottom: '12px' }}>Marketplace Listing Status</div>
          {listingPie.length === 0 ? (
            <div style={{ height: 170, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>No listings yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={170}>
              <PieChart>
                <Pie data={listingPie} cx="50%" cy="50%" innerRadius={40} outerRadius={64} paddingAngle={3} dataKey="value" nameKey="name">
                  {listingPie.map((_, idx) => <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend iconSize={9} wrapperStyle={{ fontSize: '0.73rem' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card" style={{
          background: verifyResult?.status === 'VALID' ? '#f0fdf4' : '#fff',
          borderColor: verifyResult?.status === 'VALID' ? '#86efac' : '#e2e8f0',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
            <Lock size={18} color={verifyResult?.status === 'VALID' ? '#16a34a' : '#1976D2'} />
            <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0f172a' }}>Ledger Chain Integrity</div>
          </div>
          <div style={{ fontSize: '2.1rem', fontWeight: 800, color: verifyResult?.status === 'VALID' ? '#16a34a' : '#1976D2' }}>
            {verifyResult?.status ?? 'CHECKING…'}
          </div>
          <div style={{ fontSize: '0.8rem', color: '#475569', marginTop: '4px' }}>
            {verifyResult?.checkedCount ?? 0} SHA-256 hash-chained records verified
          </div>
          <div style={{ marginTop: '12px', padding: '10px 12px', background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.75rem', color: '#64748b' }}>
            Tamper-evident sequential links across all energy settlement transactions.
          </div>
        </div>
      </div>

      {/* ── Security & Testing: JWT Validation ── */}
      <div className="card mb-xl">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '18px' }}>
          <div style={{ background: '#E3F2FD', borderRadius: '10px', padding: '9px', display: 'flex' }}>
            <Key size={19} color="#1976D2" />
          </div>
          <div>
            <div style={{ fontWeight: 700, color: '#0f172a' }}>Security &amp; Testing — JWT Validation</div>
            <div style={{ fontSize: '0.76rem', color: '#64748b' }}>Inspect token claims, role, issued/expiry timestamps without exposing signing keys</div>
          </div>
        </div>
        <JwtValidator />
      </div>

      {/* ── Collapsible Admin Setup Guide (Preserved) ── */}
      <div className="card mb-xl">
        <button onClick={() => setGuideOpen(o => !o)}
          style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ background: '#E3F2FD', borderRadius: '10px', padding: '8px', display: 'flex' }}>
              <Terminal size={18} color="#1976D2" />
            </div>
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontWeight: 700, color: '#0f172a' }}>Admin Setup Guide</div>
              <div style={{ fontSize: '0.76rem', color: '#64748b' }}>How to promote a user to ADMIN role via PostgreSQL</div>
            </div>
          </div>
          {guideOpen ? <ChevronUp size={18} color="#64748b" /> : <ChevronDown size={18} color="#64748b" />}
        </button>
        {guideOpen && (
          <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.84rem' }}>
            {[
              { step: '1', title: 'Register user normally', desc: 'Sign up at /register (ADMIN signup is disabled publicly).' },
              { step: '2', title: 'Promote in PostgreSQL', desc: "docker exec -it prosumer-postgres psql -U root -d auth_db -c \"UPDATE users SET role='ADMIN' WHERE email='user@example.com';\"" },
              { step: '3', title: 'Verify OTP login', desc: 'Log in at /login, verify 6-digit Gmail OTP, and access /admin.' },
            ].map(({ step, title, desc }) => (
              <div key={step} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                <span style={{ width: 24, height: 24, borderRadius: '50%', background: '#1976D2', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.74rem', flexShrink: 0 }}>{step}</span>
                <div>
                  <div style={{ fontWeight: 600, color: '#0f172a' }}>{title}</div>
                  <code style={{ fontSize: '0.76rem', background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px', color: '#334155', wordBreak: 'break-all' }}>{desc}</code>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Registered Users Table with Search & Role Filter ── */}
      <div className="card mb-xl" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 22px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: '#0f172a' }}>
            <Users size={17} color="#1976D2" /> Registered Users
            <span style={{ fontSize: '0.72rem', background: '#E3F2FD', color: '#1976D2', padding: '2px 8px', borderRadius: '999px' }}>{filteredUsers.length}</span>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative' }}>
              <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="Search email or name…"
                value={userSearch}
                onChange={e => setUserSearch(e.target.value)}
                className="form-input"
                style={{ paddingLeft: '30px', paddingTop: '5px', paddingBottom: '5px', fontSize: '0.8rem', width: '200px' }}
              />
            </div>
            {(['ALL', 'PROSUMER', 'CONSUMER', 'ADMIN'] as const).map(r => (
              <button key={r} onClick={() => setRoleFilter(r)}
                style={{
                  fontSize: '0.72rem', padding: '4px 10px', borderRadius: '999px', cursor: 'pointer', fontWeight: 600,
                  border: `1px solid ${roleFilter === r ? '#1976D2' : '#cbd5e1'}`,
                  background: roleFilter === r ? '#1976D2' : '#fff',
                  color: roleFilter === r ? '#fff' : '#475569',
                }}>
                {r}
              </button>
            ))}
          </div>
        </div>

        {usersLoading ? (
          <div style={{ padding: '24px' }}><LoadingSpinner /></div>
        ) : (
          <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
            <table>
              <thead>
                <tr><th>Name</th><th>Email</th><th>Role</th><th>Phone</th><th>Registered</th></tr>
              </thead>
              <tbody>
                {filteredUsers.map((u: any) => (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 600 }}>{u.fullName || '—'}</td>
                    <td className="table-mono">{u.email}</td>
                    <td>{roleBadge(u.role)}</td>
                    <td>{u.phone || '—'}</td>
                    <td className="text-muted">{u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── SHA-256 Ledger Entries Table (Fixed Schema!) ── */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 22px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <BookOpen size={17} color="#1976D2" />
            <span style={{ fontWeight: 700, color: '#0f172a' }}>Tamper-Evident Settlement Ledger</span>
            <span style={{ fontSize: '0.72rem', background: '#f0fdf4', color: '#16a34a', padding: '2px 8px', borderRadius: '999px', fontWeight: 700 }}>
              SHA-256 Chain
            </span>
          </div>
          <button onClick={() => setHowtoOpen(o => !o)} className="btn btn-secondary btn-sm">
            <HelpCircle size={13} /> {howtoOpen ? 'Hide Info' : 'How-to'}
          </button>
        </div>

        {howtoOpen && (
          <div style={{ padding: '14px 22px', background: '#E3F2FD', fontSize: '0.82rem', color: '#1e3a8a', borderBottom: '1px solid #bfdbfe' }}>
            <strong>Admin Oversight Notes:</strong> Each ledger block stores the SHA-256 hash of <code>transactionId|buyerId|sellerId|energyKwh|totalAmount|previousHash</code>. Use JWT Validator above to audit tokens and Service Health Monitor to ping Gateway routes.
          </div>
        )}

        {ledgerArr.length === 0 ? (
          <div style={{ padding: '32px', textAlign: 'center', color: '#94a3b8' }}>No ledger entries yet — records appear automatically when market orders match.</div>
        ) : (
          <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
            <table>
              <thead>
                <tr><th>#</th><th>Settlement ID</th><th>Transaction Hash</th><th>Previous Hash</th><th>Recorded</th></tr>
              </thead>
              <tbody>
                {ledgerArr.slice(0, 10).map((e: any) => (
                  <tr key={e.id}>
                    <td style={{ fontWeight: 700, color: '#1976D2' }}>{e.sequenceNumber}</td>
                    <td className="table-mono">{String(e.settlementId ?? '').slice(0, 8)}…</td>
                    <td className="table-mono" title={e.transactionHash}>{String(e.transactionHash ?? '').slice(0, 18)}…</td>
                    <td className="table-mono" title={e.previousHash}>
                      {String(e.previousHash ?? '').startsWith('000000') ? 'GENESIS' : `${String(e.previousHash ?? '').slice(0, 18)}…`}
                    </td>
                    <td className="text-muted">{e.createdAt ? new Date(e.createdAt).toLocaleString('en-IN') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <style>{`
        @keyframes apulse {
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
