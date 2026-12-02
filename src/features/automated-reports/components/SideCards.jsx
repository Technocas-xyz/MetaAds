import {
  ArrowRight, Bell, BellRing, CalendarDays, ChevronRight, ExternalLink, FlaskConical, Mail, Pencil, Users,
} from 'lucide-react'
import Modal from '../../../components/ui/Modal'
import { cn } from '../../../lib/utils'
import { useDelivery } from '../../../hooks/queries/useAutomatedReports'
import { DELIVERY_KIND, DELIVERY_STATUS, historyTime } from '../utils'

export function DeliveryPill({ status }) {
  const s = DELIVERY_STATUS[status] ?? DELIVERY_STATUS.sent
  return <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold', s.cls)}>{s.label}</span>
}

export function HistoryCard({ items, loading, onOpen, onViewAll }) {
  return (
    <section className="rounded-2xl border border-border-default bg-white p-5 shadow-card" aria-labelledby="history-card-title">
      <h2 id="history-card-title" className="text-[17px] font-bold text-text-primary">Report History</h2>
      <p className="text-xs text-text-secondary">View and manage sent reports.</p>
      <ul className="mt-4 space-y-2">
        {loading && [...Array(3)].map((_, i) => <li key={i} className="h-11 animate-pulse rounded-xl bg-slate-100" />)}
        {!loading && items.length === 0 && (
          <li className="rounded-xl bg-slate-50 px-3 py-4 text-center text-xs text-text-secondary">
            No reports sent yet. Save a report or send a test email.
          </li>
        )}
        {items.map((d) => {
          const Icon = { alert: BellRing, test: FlaskConical }[d.kind] ?? Mail
          return (
            <li key={d.id} className="flex items-center gap-2.5 rounded-xl border border-border-default px-3 py-2.5">
              <Icon size={16} className="shrink-0 text-primary-600" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-text-primary" title={`${DELIVERY_KIND[d.kind]}: ${d.subject ?? d.report_name}`}>
                {historyTime(d.created_at)}
              </span>
              <DeliveryPill status={d.status} />
              <button
                type="button"
                onClick={() => onOpen(d.id)}
                aria-label={`Open report from ${historyTime(d.created_at)}`}
                className="rounded p-1 text-text-secondary hover:bg-slate-100 hover:text-text-primary"
              >
                <ExternalLink size={15} aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        onClick={onViewAll}
        className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary-600 hover:text-primary-700"
      >
        View All History <ArrowRight size={14} aria-hidden="true" />
      </button>
    </section>
  )
}

export function QuickActions({ onRecipients, onTemplate, onAlerts, onDaily, canManage }) {
  const actions = [
    { label: 'Manage Recipients', icon: Users, onClick: onRecipients },
    { label: 'Edit Report Template', icon: Pencil, onClick: onTemplate },
    { label: 'Set Alert Rules', icon: Bell, onClick: onAlerts },
    { label: 'Schedule Daily Summary', icon: CalendarDays, onClick: onDaily, manage: true },
  ].filter((a) => canManage || !a.manage)
  return (
    <section className="rounded-2xl border border-border-default bg-white p-5 shadow-card" aria-labelledby="quick-actions-title">
      <h2 id="quick-actions-title" className="text-[17px] font-bold text-text-primary">Quick Actions</h2>
      <ul className="mt-4 space-y-2">
        {actions.map(({ label, icon: Icon, onClick }) => (
          <li key={label}>
            <button
              type="button"
              onClick={onClick}
              className="flex w-full items-center gap-3 rounded-xl border border-border-default px-3 py-2.5 text-left text-[13px] font-semibold text-text-primary hover:bg-slate-50"
            >
              <Icon size={17} className="shrink-0 text-primary-600" aria-hidden="true" />
              <span className="flex-1">{label}</span>
              <ChevronRight size={16} className="text-text-secondary" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Shows one delivery: the exact email that was sent, or why it wasn't. */
export function DeliveryViewer({ id, onClose }) {
  const { data, isLoading, error } = useDelivery(id)
  return (
    <Modal
      open={!!id}
      onOpenChange={(v) => { if (!v) onClose() }}
      size="xl"
      title={data?.subject ?? data?.report_name ?? 'Report'}
      description={data ? `${historyTime(data.created_at)} · ${DELIVERY_KIND[data.kind]} · to ${data.recipients.join(', ') || '—'}` : undefined}
    >
      <div className="space-y-3 px-6 py-5">
        {isLoading && <div className="h-64 animate-pulse rounded-xl bg-slate-100" />}
        {error && <p className="text-sm text-danger-600">Could not load this report.</p>}
        {data && (
          <>
            <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
              <DeliveryPill status={data.status} />
              {data.summary?.period_label && <span>Period: {data.summary.period_label}</span>}
            </div>
            {data.error && (
              <p className={cn('rounded-lg px-3 py-2 text-sm', data.status === 'failed' ? 'bg-red-50 text-red-700' : 'bg-slate-50 text-text-secondary')}>
                {data.error}
              </p>
            )}
            {data.html ? (
              <iframe
                title="Email content"
                srcDoc={data.html}
                sandbox=""
                className="h-[65vh] w-full rounded-xl border border-border-default bg-[#eef2f7]"
              />
            ) : !data.error && <p className="text-sm text-text-secondary">No email content was stored.</p>}
          </>
        )}
      </div>
    </Modal>
  )
}
