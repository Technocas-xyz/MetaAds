import { useState } from 'react'
import { ExternalLink, History } from 'lucide-react'
import Button from '../../../components/ui/Button'
import { useDeliveries } from '../../../hooks/queries/useAutomatedReports'
import { DELIVERY_KIND, historyTime, money } from '../utils'
import { DeliveryPill } from './SideCards'

const PAGE = 20
const SELECT = 'h-9 rounded-lg border border-border-default bg-white px-3 text-[13px] text-text-primary outline-none focus:border-primary-500'

export default function HistoryTab({ onOpen }) {
  const [kind, setKind] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const { data, isLoading, isFetching } = useDeliveries({
    limit: PAGE, offset: page * PAGE, kind: kind || undefined, status: status || undefined,
  })
  const items = data?.items ?? []
  const total = data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE))

  return (
    <section className="rounded-2xl border border-border-default bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold text-text-primary">Report History</h2>
          <p className="text-xs text-text-secondary">Every scheduled report, test email and alert, including ones that were skipped or failed.</p>
        </div>
        <div className="flex gap-2">
          <select aria-label="Type" value={kind} onChange={(e) => { setKind(e.target.value); setPage(0) }} className={SELECT}>
            <option value="">All types</option>
            <option value="report">Scheduled</option>
            <option value="test">Test</option>
            <option value="alert">Alert</option>
          </select>
          <select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0) }} className={SELECT}>
            <option value="">All statuses</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
            <option value="skipped">Skipped</option>
          </select>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-border-default">
        <table className="w-full text-left text-[13px]">
          <thead className="bg-slate-50 text-xs text-text-secondary">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Sent</th>
              <th className="px-4 py-2.5 font-semibold">Report</th>
              <th className="px-4 py-2.5 font-semibold">Type</th>
              <th className="px-4 py-2.5 font-semibold">Period</th>
              <th className="px-4 py-2.5 font-semibold">Summary</th>
              <th className="px-4 py-2.5 font-semibold">Status</th>
              <th className="px-4 py-2.5 font-semibold"><span className="sr-only">Open</span></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="px-4 py-6"><div className="h-6 animate-pulse rounded bg-slate-100" /></td></tr>}
            {!isLoading && items.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-text-secondary">
                <History size={22} className="mx-auto mb-2 text-text-tertiary" aria-hidden="true" />
                Nothing here yet.
              </td></tr>
            )}
            {items.map((d) => (
              <tr key={d.id} className="border-t border-border-default align-top">
                <td className="whitespace-nowrap px-4 py-3 text-text-primary">{historyTime(d.created_at)}</td>
                <td className="px-4 py-3">
                  <p className="font-semibold text-text-primary">{d.report_name}</p>
                  <p className="text-[11px] text-text-tertiary">{d.recipients.length} recipient{d.recipients.length === 1 ? '' : 's'}</p>
                </td>
                <td className="px-4 py-3 text-text-secondary">{DELIVERY_KIND[d.kind]}</td>
                <td className="px-4 py-3 text-text-secondary">{d.summary?.period_label ?? '—'}</td>
                <td className="max-w-[280px] px-4 py-3 text-text-secondary">
                  {d.error ? <span className={d.status === 'failed' ? 'text-red-600' : ''}>{d.error}</span>
                    : d.kind === 'alert' ? `${d.summary?.triggers ?? 0} alert trigger(s)`
                      : d.summary?.spend != null ? `${money(d.summary.spend, d.summary.currency)} spend · ${d.summary.results} results · ${d.summary.trend}` : '—'}
                </td>
                <td className="px-4 py-3"><DeliveryPill status={d.status} /></td>
                <td className="px-4 py-3 text-right">
                  <button type="button" onClick={() => onOpen(d.id)} aria-label="Open" className="rounded p-1.5 text-text-secondary hover:bg-slate-100">
                    <ExternalLink size={15} aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {total > PAGE && (
        <div className="mt-4 flex items-center justify-between text-xs text-text-secondary">
          <span>Showing {page * PAGE + 1}–{Math.min(total, (page + 1) * PAGE)} of {total}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page === 0 || isFetching} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <Button size="sm" variant="outline" disabled={page + 1 >= pages || isFetching} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      )}
    </section>
  )
}
