import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { settlementApi } from '../api'
import { LoadingSpinner, ErrorMessage, EmptyState, StatusBadge } from '../components/common'
import { BookOpen, ShieldCheck } from 'lucide-react'

export default function LedgerPage() {
  const [page, setPage] = useState(0)

  const { data, isLoading, isError } = useQuery({
    queryKey: ['ledger', page],
    queryFn: () => settlementApi.getLedger({ page, size: 10 }),
    refetchInterval: 30_000,
  })

  const { data: verifyResult, isFetching: verifying, refetch: runVerify } = useQuery({
    queryKey: ['ledger-verify'],
    queryFn: settlementApi.verify,
    refetchInterval: 60_000,
  })

  if (isLoading) return <LoadingSpinner />

  return (
    <div className="fade-in">
      <div className="page-header">
        <div className="page-title">
          <h2>Tamper-Evident Ledger</h2>
          <p>SHA-256 hash-chained record of all energy settlements</p>
        </div>
        <button className="btn btn-secondary" onClick={() => runVerify()} disabled={verifying}>
          <ShieldCheck size={16} />
          {verifying ? 'Verifying…' : 'Verify Chain'}
        </button>
      </div>

      {/* Verification status card */}
      {verifyResult && (
        <div className="card mb-lg fade-in"
          style={{ borderColor: verifyResult.status === 'VALID' ? 'var(--clr-primary)' : 'var(--clr-danger)', background: verifyResult.status === 'VALID' ? 'var(--clr-primary-glow)' : 'rgba(239,68,68,0.08)' }}>
          <div className="flex items-center gap-md">
            <ShieldCheck size={24} color={verifyResult.status === 'VALID' ? 'var(--clr-primary)' : 'var(--clr-danger)'} />
            <div>
              <div style={{ fontWeight: 700, marginBottom: '2px' }}>
                Chain Integrity: <StatusBadge status={verifyResult.status} />
              </div>
              <p style={{ fontSize: '0.85rem' }}>
                {verifyResult.checkedCount} entries verified
                {verifyResult.firstInvalidSettlementId &&
                  ` · First tampered entry: ${verifyResult.firstInvalidSettlementId}`}
              </p>
            </div>
          </div>
        </div>
      )}

      {isError && <ErrorMessage message="Failed to load ledger." />}

      {data?.content?.length === 0 ? (
        <EmptyState icon={<BookOpen />} title="Ledger is empty" description="Completed settlements will appear here." />
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Settlement ID</th>
                  <th>Transaction Hash</th>
                  <th>Previous Hash</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {data?.content?.map((e: any) => (
                  <tr key={e.id}>
                    <td style={{ fontWeight: 700, color: 'var(--clr-primary)' }}>{e.sequenceNumber}</td>
                    <td className="table-mono">{e.settlementId?.slice(0, 8)}…</td>
                    <td>
                      <span className="table-mono" title={e.transactionHash}
                        style={{ display: 'block', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {e.transactionHash}
                      </span>
                    </td>
                    <td>
                      <span className="table-mono" title={e.previousHash}
                        style={{ display: 'block', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {e.previousHash?.startsWith('000000') ? '⛓ GENESIS' : e.previousHash}
                      </span>
                    </td>
                    <td className="text-muted">{new Date(e.createdAt).toLocaleString()}</td>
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
