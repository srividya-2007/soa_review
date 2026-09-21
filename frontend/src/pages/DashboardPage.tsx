import { useQuery } from '@tanstack/react-query'
import { prosumerApi, marketApi, settlementApi } from '../api'
import { LoadingSpinner, StatusBadge } from '../components/common'
import { Zap, ShoppingCart, FileText, BookOpen, Radio, TrendingUp, DollarSign, CheckCircle } from 'lucide-react'

interface StatCardProps {
  label: string
  value: string | number
  sub?: string
  icon: React.ReactNode
  iconVariant?: 'primary' | 'accent' | 'warn'
  isPrimary?: boolean
}

function StatCard({ label, value, sub, icon, iconVariant = 'primary', isPrimary }: StatCardProps) {
  return (
    <div className="card stat-card fade-in">
      <div className="flex items-center justify-between">
        <div className={`stat-icon ${iconVariant === 'accent' ? 'accent' : iconVariant === 'warn' ? 'warn' : ''}`}>
          {icon}
        </div>
      </div>
      <div>
        <div className="stat-label">{label}</div>
        <div className={`stat-value ${isPrimary ? 'primary' : ''}`}>{value}</div>
        {sub && <div className="stat-sub">{sub}</div>}
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const { data: telSummary, isLoading: telLoading } = useQuery({
    queryKey: ['telemetry-summary'],
    queryFn: prosumerApi.getTelemetrySummary,
    refetchInterval: 15_000,
  })

  const { data: latestTel } = useQuery({
    queryKey: ['telemetry-latest'],
    queryFn: prosumerApi.getLatestTelemetry,
    refetchInterval: 15_000,
  })

  const { data: listings } = useQuery({
    queryKey: ['listings'],
    queryFn: () => marketApi.getListings({ page: 0, size: 1 }),
    refetchInterval: 15_000,
  })

  const { data: orders } = useQuery({
    queryKey: ['orders'],
    queryFn: () => marketApi.getOrders({ page: 0, size: 1 }),
    refetchInterval: 15_000,
  })

  const { data: settlementSummary } = useQuery({
    queryKey: ['settlement-summary'],
    queryFn: settlementApi.getSummary,
    refetchInterval: 15_000,
  })

  const { data: verifyResult } = useQuery({
    queryKey: ['ledger-verify'],
    queryFn: settlementApi.verify,
    refetchInterval: 60_000,  // cache for 60s
  })

  if (telLoading) return <LoadingSpinner />

  return (
    <div className="fade-in">
      <div className="page-header">
        <div className="page-title">
          <h2>Dashboard</h2>
          <p>Your prosumer energy overview — refreshes every 15 seconds</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--clr-text-500)' }}>Ledger:</span>
          {verifyResult && <StatusBadge status={verifyResult.status} />}
        </div>
      </div>

      {/* Row 1: Telemetry Cards */}
      <h3 style={{ marginBottom: '16px', color: 'var(--clr-text-300)', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
        ⚡ Energy Telemetry
      </h3>
      <div className="grid-cards grid-3 mb-xl">
        <StatCard
          label="Total Renewable Generation"
          value={`${Number(telSummary?.totalGeneratedKwh ?? 0).toFixed(2)} kWh`}
          icon={<Zap size={20} />}
          isPrimary
        />
        <StatCard
          label="Current Consumption"
          value={`${Number(latestTel?.consumedKwh ?? 0).toFixed(2)} kWh`}
          sub="Latest reading"
          icon={<Radio size={20} />}
          iconVariant="accent"
        />
        <StatCard
          label="Available Surplus"
          value={`${Number(telSummary?.availableSurplusKwh ?? 0).toFixed(2)} kWh`}
          sub="Ready to trade"
          icon={<TrendingUp size={20} />}
          isPrimary
        />
      </div>

      {/* Row 2: Market Cards */}
      <h3 style={{ marginBottom: '16px', color: 'var(--clr-text-300)', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
        🏪 Market Activity
      </h3>
      <div className="grid-cards grid-3 mb-xl">
        <StatCard
          label="Active Energy Listings"
          value={listings?.totalElements ?? 0}
          sub="Open + Partially matched"
          icon={<Zap size={20} />}
        />
        <StatCard
          label="Open Buy Orders"
          value={orders?.totalElements ?? 0}
          sub="Pending match"
          icon={<ShoppingCart size={20} />}
          iconVariant="accent"
        />
        <StatCard
          label="Completed Trades"
          value={settlementSummary?.completedTradesCount ?? 0}
          sub="All time"
          icon={<CheckCircle size={20} />}
        />
      </div>

      {/* Row 3: Settlement Cards */}
      <h3 style={{ marginBottom: '16px', color: 'var(--clr-text-300)', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
        💰 Settlement Summary
      </h3>
      <div className="grid-cards grid-2">
        <StatCard
          label="Total Energy Traded"
          value={`${Number(settlementSummary?.totalEnergyKwh ?? 0).toFixed(2)} kWh`}
          icon={<FileText size={20} />}
          iconVariant="accent"
        />
        <StatCard
          label="Total Settlement Amount"
          value={`₹ ${Number(settlementSummary?.totalSettlementAmount ?? 0).toFixed(2)}`}
          icon={<DollarSign size={20} />}
          isPrimary
        />
      </div>

      {/* Ledger verify detail */}
      {verifyResult && (
        <div className="card mt-lg" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div style={{ fontWeight: 600, marginBottom: '4px' }}>
              <BookOpen size={16} style={{ display: 'inline', marginRight: '8px', verticalAlign: 'middle' }} />
              Ledger Chain Status
            </div>
            <p style={{ fontSize: '0.85rem' }}>
              {verifyResult.checkedCount} entries verified
              {verifyResult.firstInvalidSettlementId && ` · First invalid: ${verifyResult.firstInvalidSettlementId}`}
            </p>
          </div>
          <StatusBadge status={verifyResult.status} />
        </div>
      )}
    </div>
  )
}
