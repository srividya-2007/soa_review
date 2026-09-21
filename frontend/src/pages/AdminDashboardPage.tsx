import { useQuery } from '@tanstack/react-query'
import { marketApi, settlementApi } from '../api'
import { LoadingSpinner } from '../components/common'
import { Shield, Zap, FileText, BookOpen } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

export default function AdminDashboardPage() {
  const { data: listings, isLoading: listLoading } = useQuery({
    queryKey: ['admin-listings'],
    queryFn: () => marketApi.getListings({ page: 0, size: 100 }),
    refetchInterval: 30_000,
  })

  const { data: ledger } = useQuery({
    queryKey: ['admin-ledger'],
    queryFn: () => settlementApi.getLedger({ page: 0, size: 5 }),
    refetchInterval: 30_000,
  })

  const { data: verify } = useQuery({
    queryKey: ['ledger-verify'],
    queryFn: settlementApi.verify,
    refetchInterval: 60_000,
  })

  if (listLoading) return <LoadingSpinner />

  // Status distribution chart data
  const statusCounts = listings?.content?.reduce((acc: Record<string, number>, l: any) => {
    acc[l.status] = (acc[l.status] ?? 0) + 1
    return acc
  }, {}) ?? {}

  const chartData = Object.entries(statusCounts).map(([name, count]) => ({ name, count }))

  return (
    <div className="fade-in">
      <div className="page-header">
        <div className="page-title">
          <h2>Admin Dashboard</h2>
          <p>Platform-wide overview — all users</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--clr-accent-glow)', padding: '6px 14px', borderRadius: 'var(--radius-full)', border: '1px solid rgba(99,102,241,0.3)' }}>
          <Shield size={16} color="var(--clr-accent)" />
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--clr-accent)' }}>ADMIN</span>
        </div>
      </div>

      <div className="grid-cards grid-3 mb-xl">
        <div className="card stat-card">
          <div className="stat-icon"><Zap size={20} /></div>
          <div className="stat-label">Total Listings</div>
          <div className="stat-value">{listings?.totalElements ?? 0}</div>
        </div>
        <div className="card stat-card">
          <div className="stat-icon"><FileText size={20} /></div>
          <div className="stat-label">Ledger Entries</div>
          <div className="stat-value">{ledger?.totalElements ?? 0}</div>
        </div>
        <div className="card stat-card">
          <div className={`stat-icon ${verify?.status === 'VALID' ? '' : 'warn'}`}>
            <BookOpen size={20} />
          </div>
          <div className="stat-label">Chain Integrity</div>
          <div className={`stat-value ${verify?.status === 'VALID' ? 'primary' : ''}`}
            style={{ color: verify?.status !== 'VALID' ? 'var(--clr-danger)' : undefined }}>
            {verify?.status ?? '—'}
          </div>
          <div className="stat-sub">{verify?.checkedCount ?? 0} entries checked</div>
        </div>
      </div>

      {/* Listings by Status chart */}
      {chartData.length > 0 && (
        <div className="card mb-xl">
          <h3 style={{ marginBottom: '20px' }}>Listings by Status</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData}>
              <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 11 }} />
              <YAxis stroke="#64748b" tick={{ fontSize: 11 }} />
              <Tooltip
                contentStyle={{ background: '#1a2235', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px', color: '#f1f5f9' }}
              />
              <Bar dataKey="count" fill="#22d3a0" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Recent Ledger entries */}
      <div className="card">
        <h3 style={{ marginBottom: '16px' }}>Recent Ledger Entries</h3>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Settlement ID</th>
                <th>Hash (truncated)</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {ledger?.content?.map((e: any) => (
                <tr key={e.id}>
                  <td style={{ color: 'var(--clr-primary)', fontWeight: 700 }}>{e.sequenceNumber}</td>
                  <td className="table-mono">{e.settlementId?.slice(0, 12)}…</td>
                  <td className="table-mono" style={{ color: 'var(--clr-text-500)' }}>{e.transactionHash?.slice(0, 20)}…</td>
                  <td className="text-muted">{new Date(e.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
