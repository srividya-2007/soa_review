import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { settlementApi } from '../api'
import { LoadingSpinner, ErrorMessage, EmptyState, StatusBadge } from '../components/common'
import { FileText } from 'lucide-react'

export default function SettlementsPage() {
  const [page, setPage] = useState(0)

  const { data, isLoading, isError } = useQuery({
    queryKey: ['settlements', page],
    queryFn: () => settlementApi.getSettlements({ page, size: 10 }),
    refetchInterval: 15_000,
  })

  if (isLoading) return <LoadingSpinner />

  return (
    <div className="fade-in">
      <div className="page-header">
        <div className="page-title">
          <h2>Settlements</h2>
          <p>All your energy trade settlements — as buyer or seller</p>
        </div>
      </div>

      {isError && <ErrorMessage message="Failed to load settlements." />}

      {data?.content?.length === 0 ? (
        <EmptyState icon={<FileText />} title="No settlements yet" description="Complete a trade match to see settlements here." />
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Transaction ID</th>
                  <th>Energy (kWh)</th>
                  <th>Price / kWh</th>
                  <th>Total Amount</th>
                  <th>Status</th>
                  <th>Completed</th>
                </tr>
              </thead>
              <tbody>
                {data?.content?.map((s: any) => (
                  <tr key={s.id}>
                    <td className="table-mono">{s.id?.slice(0, 8)}…</td>
                    <td className="table-mono">{s.transactionId?.slice(0, 8)}…</td>
                    <td>{Number(s.energyKwh).toFixed(2)}</td>
                    <td>₹ {Number(s.pricePerKwh).toFixed(2)}</td>
                    <td className="text-primary" style={{ fontWeight: 600 }}>₹ {Number(s.totalAmount).toFixed(2)}</td>
                    <td><StatusBadge status={s.status} /></td>
                    <td className="text-muted">
                      {s.completedAt ? new Date(s.completedAt).toLocaleString() : '—'}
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
