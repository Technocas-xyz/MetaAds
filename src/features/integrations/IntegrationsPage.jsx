import { useEffect, useState } from 'react'
import { Plus, RefreshCw, Code2, TerminalSquare, Clock, AlertCircle } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import Tooltip from '../../components/ui/Tooltip'
import PlatformIcon from '../../components/shared/PlatformIcon'
import { metaConnection, useFbStatus, useFbSyncStatus, useTriggerFbSync } from '../../hooks/queries/useOwnAds'
import { formatRelative, formatDateTime } from '../../lib/formatters'
import { cn } from '../../lib/utils'

// ── Brand marks (simple inline SVGs, no external assets) ───────────────────────

function MetaLogo({ size = 26 }) {
  return (
    <svg width={size} height={size * 0.62} viewBox="0 0 36 22" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="meta-grad" x1="0" y1="0" x2="36" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#0064E1" />
          <stop offset="0.5" stopColor="#0082FB" />
          <stop offset="1" stopColor="#0064E1" />
        </linearGradient>
      </defs>
      <path
        d="M18 11c-3-4.5-5.5-7-8.5-7C6.4 4 4 7.1 4 11s2.4 7 5.5 7c3 0 5.5-2.5 8.5-7s5.5-7 8.5-7c3.1 0 5.5 3.1 5.5 7s-2.4 7-5.5 7c-3 0-5.5-2.5-8.5-7Z"
        stroke="url(#meta-grad)"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function GoogleAdsLogo({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <line x1="12" y1="5" x2="7.2" y2="13.6" stroke="#FBBC04" strokeWidth="5" strokeLinecap="round" />
      <line x1="12" y1="5" x2="18" y2="17.5" stroke="#4285F4" strokeWidth="5" strokeLinecap="round" />
      <circle cx="6" cy="17.6" r="2.6" fill="#34A853" />
    </svg>
  )
}

function LogoTile({ children }) {
  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border-default bg-white shadow-sm">
      {children}
    </div>
  )
}

// ── Status pill ("● Connected" / "Not Connected" / "Error") ────────────────────

const STATUS_STYLES = {
  connected:  { label: 'Connected',     cls: 'text-green-700',      dot: 'bg-green-500' },
  error:      { label: 'Error',         cls: 'text-red-600',        dot: 'bg-red-500' },
  off:        { label: 'Not Connected', cls: 'text-text-secondary', dot: 'bg-gray-300' },
  soon:       { label: 'Coming soon',   cls: 'text-text-tertiary',  dot: 'bg-gray-300' },
}

function StatusLabel({ status, hint }) {
  const s = STATUS_STYLES[status] ?? STATUS_STYLES.off
  const pill = (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold', s.cls)}>
      <span className={cn('h-2 w-2 rounded-full', s.dot)} aria-hidden="true" />
      {s.label}
    </span>
  )
  return hint ? <Tooltip content={hint}>{pill}</Tooltip> : pill
}

// ── One integration row ────────────────────────────────────────────────────────

function IntegrationRow({ logo, name, description, meta, status, statusHint, actions }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border-default bg-white px-4 py-3.5 transition-colors hover:border-slate-300 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <LogoTile>{logo}</LogoTile>
        <div className="min-w-0">
          <p className="text-sm font-bold text-text-primary">{name}</p>
          <p className="text-xs text-text-secondary">{description}</p>
          {meta && <div className="mt-1 text-[11px] text-text-tertiary">{meta}</div>}
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-between gap-4 pl-[58px] sm:justify-end sm:pl-0">
        <div className="sm:w-[110px] sm:text-right">
          <StatusLabel status={status} hint={statusHint} />
        </div>
        <div className="flex items-center gap-1.5">{actions}</div>
      </div>
    </div>
  )
}

/** A disabled button that still shows its tooltip (disabled buttons swallow pointer events). */
function ComingSoonButton({ label = 'Connect' }) {
  return (
    <Tooltip content="Coming soon - only Meta is supported today">
      <span tabIndex={0} className="inline-flex rounded-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
        <Button variant="outline" size="sm" disabled className="pointer-events-none min-w-[92px]">
          {label}
        </Button>
      </span>
    </Tooltip>
  )
}

function lastSyncText(sync) {
  const current = sync?.current
  if (current?.status === 'running') {
    const n = current.ads_processed
    return (
      <span className="inline-flex items-center gap-1 text-primary-600">
        <RefreshCw size={11} className="animate-spin" aria-hidden="true" />
        Syncing now{n ? ` - ${n} ads processed` : '...'}
      </span>
    )
  }
  const last = sync?.history?.[0]
  if (!last) return 'Never synced'
  const when = last.completed_at || last.started_at
  if (last.status === 'failed') {
    return (
      <span className="inline-flex items-center gap-1 text-red-600">
        <AlertCircle size={11} aria-hidden="true" />
        Last sync failed {formatRelative(last.started_at)}
      </span>
    )
  }
  if (last.status === 'running') return `Sync started ${formatRelative(last.started_at)}`
  return (
    <span className="inline-flex items-center gap-1" title={formatDateTime(when)}>
      <Clock size={11} aria-hidden="true" />
      Last synced {formatRelative(when)}
      {typeof last.ads_received === 'number' && ` - ${last.ads_received} ads`}
    </span>
  )
}

// ── Add Integration dialog (honest catalogue, no fake connect flow) ──────────

function AddIntegrationModal({ open, onOpenChange, metaStatus }) {
  const items = [
    {
      key: 'meta',
      logo: <MetaLogo size={24} />,
      name: 'Facebook Ads (Meta)',
      note: metaStatus === 'connected'
        ? 'Connected. Credentials are set on the server.'
        : 'Set FB_ACCESS_TOKEN and FB_AD_ACCOUNT_ID on the server to connect.',
      badge: metaStatus === 'connected' ? 'connected' : 'server',
    },
    { key: 'google', logo: <GoogleAdsLogo size={22} />, name: 'Google Ads', note: 'Not supported yet.', badge: 'soon' },
    { key: 'tiktok', logo: <PlatformIcon platform="TikTok" size={22} />, name: 'TikTok Ads', note: 'Not supported yet.', badge: 'soon' },
    { key: 'api', logo: <Code2 size={20} className="text-primary-600" />, name: 'Custom API', note: 'Not supported yet.', badge: 'soon' },
  ]
  const BADGE = {
    connected: 'bg-green-50 text-green-700',
    server:    'bg-primary-50 text-primary-700',
    soon:      'bg-slate-100 text-text-secondary',
  }
  const BADGE_LABEL = { connected: 'Connected', server: 'Server config', soon: 'Coming soon' }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Add Integration"
      description="Data sources Decoinks can pull ad data from."
      footer={<Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>}
    >
      <Modal.Body className="space-y-2.5">
        {items.map((it) => (
          <div key={it.key} className="flex items-center gap-3 rounded-xl border border-border-default px-3.5 py-3">
            <LogoTile>{it.logo}</LogoTile>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-text-primary">{it.name}</p>
              <p className="text-xs text-text-secondary">{it.note}</p>
            </div>
            <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold', BADGE[it.badge])}>
              {BADGE_LABEL[it.badge]}
            </span>
          </div>
        ))}
        <p className="pt-1 text-xs text-text-tertiary">
          Only Meta (Facebook &amp; Instagram) is integrated today. Other sources will appear here as they become available.
        </p>
      </Modal.Body>
    </Modal>
  )
}

// ── Page ────────────────────────────────────────────────────────────────────────

function RowSkeleton() {
  return (
    <div className="flex items-center gap-3.5 rounded-xl border border-border-default px-4 py-3.5">
      <div className="skeleton h-11 w-11 rounded-xl" />
      <div className="flex-1 space-y-2">
        <div className="skeleton h-3.5 w-32 rounded" />
        <div className="skeleton h-3 w-56 rounded" />
      </div>
      <div className="skeleton h-8 w-24 rounded-btn" />
    </div>
  )
}

export default function IntegrationsPage() {
  const [addOpen, setAddOpen] = useState(false)
  const statusQ = useFbStatus()
  const syncQ   = useFbSyncStatus()
  const trigger = useTriggerFbSync()

  const meta = metaConnection(statusQ)
  const syncRunning = syncQ.data?.current?.status === 'running'

  // Keep the "last sync" line fresh while a sync is in progress.
  const { refetch: refetchSync } = syncQ
  useEffect(() => {
    if (!syncRunning) return undefined
    const t = window.setInterval(() => refetchSync(), 5000)
    return () => window.clearInterval(t)
  }, [syncRunning, refetchSync])

  const canSync = statusQ.data?.token_present && statusQ.data?.account_id_set

  return (
    <div className="space-y-5">
      <PageHeader
        title="Integrations"
        subtitle="Connect your ad accounts and other data sources via API."
        rightSlot={
          <Button variant="primary" icon={Plus} onClick={() => setAddOpen(true)}>
            Add Integration
          </Button>
        }
      />

      <Card padding="md">
        <div className="space-y-3">
          {statusQ.isLoading ? (
            <RowSkeleton />
          ) : (
            <IntegrationRow
              logo={<MetaLogo />}
              name="Facebook Ads"
              description="Connect your Meta (Facebook & Instagram) ad account."
              status={meta.status}
              statusHint={meta.hint}
              meta={
                <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  {statusQ.data?.account_id_preview && (
                    <span>Account {statusQ.data.account_id_preview}</span>
                  )}
                  {statusQ.data?.account_id_preview && <span aria-hidden="true">&middot;</span>}
                  {syncQ.isLoading ? <span>Checking last sync...</span> : lastSyncText(syncQ.data)}
                </span>
              }
              actions={
                <>
                  <Tooltip content="Open the Meta API Explorer">
                    <Button
                      variant="ghost"
                      size="sm"
                      to="/facebook/explorer"
                      aria-label="Open the Meta API Explorer"
                      className="w-8 px-0 text-text-secondary"
                    >
                      <TerminalSquare size={15} aria-hidden="true" />
                    </Button>
                  </Tooltip>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={RefreshCw}
                    loading={trigger.isPending}
                    disabled={!canSync || syncRunning}
                    onClick={() => trigger.mutate()}
                    className="min-w-[92px]"
                    title={canSync ? undefined : 'Connect the Meta account on the server first'}
                  >
                    {syncRunning ? 'Syncing' : 'Sync Now'}
                  </Button>
                </>
              }
            />
          )}

          <IntegrationRow
            logo={<GoogleAdsLogo />}
            name="Google Ads"
            description="Connect your Google Ads account."
            status="off"
            actions={<ComingSoonButton />}
          />

          <IntegrationRow
            logo={<PlatformIcon platform="TikTok" size={24} />}
            name="TikTok Ads"
            description="Track your TikTok advertising performance."
            status="off"
            actions={<ComingSoonButton />}
          />

          <IntegrationRow
            logo={<Code2 size={20} className="text-primary-600" />}
            name="Custom API"
            description="Connect via API to fetch additional ad data."
            status="off"
            actions={<ComingSoonButton label="Configure" />}
          />
        </div>
      </Card>

      <AddIntegrationModal open={addOpen} onOpenChange={setAddOpen} metaStatus={meta.status} />
    </div>
  )
}
