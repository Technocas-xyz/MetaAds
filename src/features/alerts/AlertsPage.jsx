import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertOctagon, AlertTriangle, Info, ArrowRight, CheckCircle2, Clock } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Card from '../../components/ui/Card'
import { useAlerts } from '../../hooks/queries/useAlerts'
import { formatRelative } from '../../lib/formatters'
import { cn } from '../../lib/utils'

const LEVELS = {
  danger:  { icon: AlertOctagon,  tile: 'bg-red-50 text-red-600',      label: 'Critical' },
  warning: { icon: AlertTriangle, tile: 'bg-amber-50 text-amber-600',  label: 'Warning' },
  info:    { icon: Info,          tile: 'bg-primary-50 text-primary-600', label: 'Info' },
}

const FILTERS = [
  { id: 'all',     label: 'All' },
  { id: 'danger',  label: 'Critical' },
  { id: 'warning', label: 'Warnings' },
  { id: 'info',    label: 'Info' },
]

function AlertRow({ alert }) {
  const lvl = LEVELS[alert.level] ?? LEVELS.info
  const Icon = lvl.icon
  return (
    <div className="flex items-start gap-3.5 px-5 py-4 transition-colors hover:bg-slate-50/70 sm:items-center">
      <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', lvl.tile)}>
        <Icon size={19} aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-text-primary">{alert.title}</p>
        <p className="text-xs text-text-secondary">{alert.description}</p>
        {alert.time && (
          <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-text-tertiary">
            <Clock size={11} aria-hidden="true" />
            {formatRelative(alert.time)}
          </p>
        )}
      </div>
      {alert.to && (
        <Link
          to={alert.to}
          className="inline-flex shrink-0 items-center gap-1 rounded-btn px-2.5 py-1.5 text-xs font-semibold text-primary-600 transition-colors hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
        >
          View
          <ArrowRight size={13} aria-hidden="true" />
        </Link>
      )}
    </div>
  )
}

function RowSkeleton() {
  return (
    <div className="flex items-center gap-3.5 px-5 py-4">
      <div className="skeleton h-10 w-10 rounded-xl" />
      <div className="flex-1 space-y-2">
        <div className="skeleton h-3.5 w-48 rounded" />
        <div className="skeleton h-3 w-72 max-w-full rounded" />
      </div>
      <div className="skeleton h-6 w-14 rounded" />
    </div>
  )
}

export default function AlertsPage() {
  const { alerts, isLoading } = useAlerts()
  const [filter, setFilter] = useState('all')

  const counts = alerts.reduce((acc, a) => ({ ...acc, [a.level]: (acc[a.level] ?? 0) + 1 }), {})
  // Fall back to "All" if the selected level no longer has any alerts.
  const activeFilter = filter !== 'all' && !counts[filter] ? 'all' : filter
  const visible = activeFilter === 'all' ? alerts : alerts.filter((a) => a.level === activeFilter)

  return (
    <div className="space-y-5">
      <PageHeader
        title="Alerts"
        subtitle="Important changes across your ads and competitors."
      />

      {isLoading ? (
        <Card noPad>
          <div className="divide-y divide-slate-100">
            {[0, 1, 2].map((i) => <RowSkeleton key={i} />)}
          </div>
        </Card>
      ) : alerts.length === 0 ? (
        <Card>
          <div role="status" className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-green-50">
              <CheckCircle2 size={26} className="text-green-600" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-text-primary">You&apos;re all caught up</p>
              <p className="text-sm text-text-tertiary">Nothing needs your attention right now.</p>
            </div>
          </div>
        </Card>
      ) : (
        <Card
          noPad
          title={`${alerts.length} active alert${alerts.length === 1 ? '' : 's'}`}
          headerRight={
            <div className="flex flex-wrap gap-1" role="tablist" aria-label="Filter alerts">
              {FILTERS.filter((f) => f.id === 'all' || counts[f.id]).map((f) => {
                const n = f.id === 'all' ? alerts.length : counts[f.id]
                const active = activeFilter === f.id
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(f.id)}
                    className={cn(
                      'rounded-full px-3 py-1 text-xs font-semibold transition-colors',
                      active
                        ? 'bg-primary-600 text-white'
                        : 'bg-slate-100 text-text-secondary hover:bg-slate-200 hover:text-text-primary'
                    )}
                  >
                    {f.label} <span className={active ? 'text-white/80' : 'text-text-tertiary'}>{n}</span>
                  </button>
                )
              })}
            </div>
          }
        >
          <div className="divide-y divide-slate-100">
            {visible.map((a) => <AlertRow key={a.id} alert={a} />)}
          </div>
        </Card>
      )}
    </div>
  )
}
