import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  ArrowLeft, ExternalLink, Edit2, RotateCcw, SkipForward, RefreshCw,
  Flag, Save, Check, MessageSquare, Tag, Compass, Gift,
  DollarSign, Layout, Package, Users, Star, BarChart2,
  ChevronDown, ChevronUp, Globe2, Clock, Layers, Sparkles, Copy,
  ArrowUpRight, SearchX,
} from 'lucide-react'
import toast from 'react-hot-toast'
import PageHeader from '../../components/ui/PageHeader'
import Card from '../../components/ui/Card'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import EstSpend from '../../components/ui/EstSpend'
import ConfidenceBadge from '../../components/ui/ConfidenceBadge'
import HookTypeBadge from '../../components/ui/HookTypeBadge'
import { Tabs, TabsContent } from '../../components/ui/Tabs'
import StatusPill from '../../components/shared/StatusPill'
import PlatformIcon from '../../components/shared/PlatformIcon'
import { useAd, useUpdateAd } from '../../hooks/queries/useAds'
import { useAnalyzeAd } from '../../hooks/queries/useAI'
import { useCompetitor } from '../../hooks/queries/useCompetitors'
import { getConfidenceLevel } from '../../lib/confidence'
import { nicheLabel } from '../../lib/constants'
import useUIStore from '../../store/useUIStore'
import { cn } from '../../lib/utils'
import CompetitorAvatar from '../ads-library/components/CompetitorAvatar'
import { AdCreative } from '../ads-library/components/AdCard'
import {
  parsePlatforms, liveStatusLabel, REVIEW_STATUS_LABEL, fmtDate, daysLabel,
  domainOf, analysisStatusOf,
} from '../ads-library/components/adMeta'

const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'copy',     label: 'Ad Copy' },
  { value: 'analysis', label: 'Analysis' },
  { value: 'page',     label: 'Page' },
]

const TIER_COLOR = { 1: 'red', 2: 'amber', 3: 'slate' }

// ── Page skeleton ──────────────────────────────────────────────────────────────
function Skeleton() {
  return (
    <div className="space-y-5">
      <div className="h-8 w-20 animate-pulse rounded-btn bg-gray-200" />
      <div className="space-y-2">
        <div className="h-7 w-48 animate-pulse rounded bg-gray-200" />
        <div className="h-4 w-80 animate-pulse rounded bg-gray-200" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="animate-pulse rounded-card border border-border-default bg-white p-4 shadow-card lg:col-span-2">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-full bg-gray-200" />
            <div className="space-y-1.5">
              <div className="h-3.5 w-32 rounded bg-gray-200" />
              <div className="h-3 w-20 rounded bg-gray-100" />
            </div>
          </div>
          <div className="mt-4 h-3 w-full rounded bg-gray-100" />
          <div className="mt-2 h-3 w-2/3 rounded bg-gray-100" />
          <div className="mt-4 aspect-[4/3] rounded-lg bg-gray-100" />
          <div className="mt-4 h-10 rounded bg-gray-100" />
        </div>
        <div className="space-y-4 lg:col-span-3">
          <div className="h-10 w-80 animate-pulse rounded-xl bg-gray-200" />
          <div className="animate-pulse rounded-card border border-border-default bg-white p-5 shadow-card">
            {Array.from({ length: 8 }).map((_, j) => (
              <div key={j} className="flex justify-between border-b border-slate-100 py-3 last:border-0">
                <div className="h-3.5 w-24 rounded bg-gray-100" />
                <div className="h-3.5 w-28 rounded bg-gray-200" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── AI Insight row with inline edit ───────────────────────────────────────────
const INSIGHT_META = [
  { key: 'hook',            label: 'Hook',            icon: MessageSquare, apiKey: 'hook_text'   },
  { key: 'hook_type',       label: 'Hook Type',       icon: Tag,           apiKey: 'hook_type'   },
  { key: 'angle',           label: 'Angle',           icon: Compass,       apiKey: 'angle'       },
  { key: 'offer_type',      label: 'Offer Type',      icon: Gift,          apiKey: 'offer_type'  },
  { key: 'offer_value',     label: 'Offer Value',     icon: DollarSign,    apiKey: 'offer_value' },
  { key: 'creative_format', label: 'Creative Format', icon: Layout,        apiKey: null          },
  { key: 'product_line',    label: 'Product Line',    icon: Package,       apiKey: null          },
  { key: 'audience_type',   label: 'Audience Type',   icon: Users,         apiKey: null          },
  { key: 'usp_detected',    label: 'USP Detected',    icon: Star,          apiKey: null          },
]

function InsightRow({ adId, meta, data, updateAd }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft]     = useState(data.value ?? '')
  const level                 = getConfidenceLevel(data.confidence)
  const isLow                 = level === 'Low'

  const save = () => {
    const trimmed = (draft ?? '').trim()
    if (trimmed && trimmed !== data.value && meta.apiKey) {
      updateAd.mutate(
        { id: adId, [meta.apiKey]: trimmed },
        { onSuccess: () => toast.success(`${meta.label} updated`) }
      )
    }
    setEditing(false)
  }

  const Icon = meta.icon

  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-lg py-2.5 pl-3 pr-1 transition-colors',
        isLow ? 'border-l-2 border-danger-400 bg-danger-50/40' : 'border-l-2 border-transparent hover:bg-slate-50'
      )}
    >
      <Icon size={14} className="mt-0.5 flex-shrink-0 text-text-secondary" />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium uppercase tracking-wide text-text-tertiary">{meta.label}</p>
        {editing ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter')  { e.preventDefault(); save() }
              if (e.key === 'Escape') { setDraft(data.value ?? ''); setEditing(false) }
            }}
            onBlur={save}
            className="mt-0.5 w-full rounded border border-primary-400 bg-white px-2 py-1 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-primary-500"
          />
        ) : (
          <button
            type="button"
            onClick={() => { setDraft(data.value ?? ''); setEditing(true) }}
            title="Click to edit"
            className="group flex items-center gap-1 text-left"
          >
            <span className="mt-0.5 text-sm font-medium text-text-primary transition-colors group-hover:text-primary-600">
              {data.value ?? '—'}
            </span>
            <Edit2 size={10} className="flex-shrink-0 opacity-0 transition-opacity group-hover:opacity-40" />
          </button>
        )}
      </div>
      <div className="flex flex-shrink-0 flex-col items-end gap-1 pt-0.5">
        <ConfidenceBadge score={data.confidence} />
        {isLow && <span className="text-[11px] font-medium text-danger-600">Needs review</span>}
      </div>
    </div>
  )
}

// ── Evidence row ───────────────────────────────────────────────────────────────
function EvidenceRow({ label, text }) {
  if (!text) return null
  return (
    <div className="space-y-0.5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-text-tertiary">{label}</p>
      <p className="text-sm leading-relaxed text-text-secondary">
        {text.startsWith('"') ? <span className="italic">{text}</span> : text}
      </p>
    </div>
  )
}

// ── Sticky action bar ──────────────────────────────────────────────────────────
function StickyActionBar({ ad, onSkip, onRerun, isRerunning }) {
  const { sidebarCollapsed } = useUIStore()
  const navigate             = useNavigate()
  const updateAd             = useUpdateAd()

  const handleFlag = () => {
    updateAd.mutate(
      { id: ad.id, status: 'flagged' },
      { onSuccess: () => toast.success('Marked as low confidence') }
    )
  }

  const handleApprove = () => {
    updateAd.mutate(
      { id: ad.id, status: 'approved' },
      { onSuccess: () => { toast.success('Ad approved'); navigate('/ads') } }
    )
  }

  const handleSaveNext = () => {
    const nextId = String(Number(ad.id) + 1)
    toast.success('Saved')
    navigate(`/ads/${nextId}`)
  }

  return (
    <div
      className={cn(
        'fixed inset-x-0 bottom-0 z-30 border-t border-border-default bg-white/95 shadow-lg backdrop-blur-sm',
        'transition-all duration-200',
        sidebarCollapsed ? 'lg:pl-14' : 'lg:pl-56'
      )}
    >
      <div className="flex items-center gap-2 overflow-x-auto px-4 py-2.5 sm:justify-end sm:overflow-visible">
        <Button variant="ghost" size="sm" icon={SkipForward} onClick={onSkip}>
          Skip
        </Button>
        <Button variant="ghost" size="sm" icon={RefreshCw} loading={isRerunning} onClick={onRerun}>
          Re-run AI
        </Button>
        <div className="mx-1 hidden h-5 w-px bg-border-default sm:block" />
        <Button variant="warning" size="sm" icon={Flag} onClick={handleFlag}>
          Mark as Low Confidence
        </Button>
        <Button variant="outline" size="sm" icon={Save} onClick={handleSaveNext}>
          Save &amp; Review Next
        </Button>
        <Button variant="success" size="sm" icon={Check} onClick={handleApprove}>
          Approve &amp; Publish
        </Button>
      </div>
    </div>
  )
}

// ── Left column: Facebook-style ad preview ─────────────────────────────────────
function AdPreviewCard({ ad }) {
  const [expanded, setExpanded] = useState(false)
  const text      = ad.primary_text ?? ''
  const long      = text.length > 220
  const shown     = long && !expanded ? `${text.slice(0, 220).trimEnd()}…` : text
  const domain    = domainOf(ad.landing_url) ?? ad.competitor?.domain ?? null
  const analyzed  = analysisStatusOf(ad) === 'analyzed'
  const platforms = parsePlatforms(ad.platform)

  return (
    <Card noPad className="overflow-hidden">
      {/* Page header */}
      <div className="flex items-center gap-3 px-4 pt-4">
        <CompetitorAvatar name={ad.competitor?.name} logo={ad.competitor?.logo_url} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-text-primary">{ad.competitor?.name ?? 'Unknown page'}</p>
          <p className="flex items-center gap-1 text-xs text-text-secondary">
            Sponsored <span aria-hidden="true">&middot;</span> <Globe2 size={11} aria-hidden="true" />
          </p>
        </div>
        <div className="flex items-center gap-1">
          {platforms.map((p) => (
            <span key={p} title={p}><PlatformIcon platform={p} size={16} /></span>
          ))}
        </div>
      </div>

      {/* Body copy */}
      {text ? (
        <p className="whitespace-pre-wrap px-4 py-3 text-sm leading-relaxed text-text-primary">
          {shown}
          {long && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="ml-1 font-semibold text-text-secondary hover:underline"
            >
              {expanded ? 'See less' : 'See more'}
            </button>
          )}
        </p>
      ) : (
        <div className="h-3" />
      )}

      {/* Creative */}
      <AdCreative
        ad={ad}
        className="flex min-h-[14rem] w-full border-y border-slate-100 bg-slate-50"
        imgClassName="h-auto max-h-[32rem] object-contain"
      />

      {/* Link preview bar */}
      <div className="flex items-center justify-between gap-3 bg-slate-50 px-4 py-3">
        <div className="min-w-0">
          {domain && <p className="truncate text-[11px] uppercase tracking-wide text-text-tertiary">{domain}</p>}
          <p className="line-clamp-2 text-sm font-semibold leading-snug text-text-primary">
            {ad.headline ?? 'No headline captured'}
          </p>
        </div>
        {ad.cta && (
          ad.landing_url ? (
            <a
              href={ad.landing_url}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 rounded-md bg-slate-200 px-3 py-1.5 text-sm font-semibold text-text-primary transition-colors hover:bg-slate-300"
            >
              {ad.cta}
            </a>
          ) : (
            <span className="shrink-0 rounded-md bg-slate-200 px-3 py-1.5 text-sm font-semibold text-text-primary">
              {ad.cta}
            </span>
          )
        )}
      </div>

      {/* Real stats (Meta doesn't expose reactions for competitor ads) */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-slate-100 px-4 py-3 text-xs font-medium text-text-secondary">
        <span className="inline-flex items-center gap-1.5" title="Days the ad has been running">
          <Clock size={14} className="text-text-tertiary" /> {daysLabel(ad.running_since_days)} running
        </span>
        <span className="inline-flex items-center gap-1.5" title="Creative variants Meta groups under this ad">
          <Layers size={14} className="text-text-tertiary" /> {ad.variants ?? 0} variant{ad.variants === 1 ? '' : 's'}
        </span>
        <span className="inline-flex items-center gap-1.5" title="AI analysis confidence">
          <Sparkles size={14} className="text-text-tertiary" />
          {analyzed ? `${Math.round(ad.confidence_score ?? 0)}% confidence` : 'Not analyzed'}
        </span>
      </div>
    </Card>
  )
}

// ── Right column pieces ────────────────────────────────────────────────────────
function InfoRow({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-3">
      <dt className="text-sm text-text-secondary">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-semibold text-text-primary">{children ?? '—'}</dd>
    </div>
  )
}

function ExtLink({ href, children }) {
  if (!href) return <span className="font-normal text-text-tertiary">—</span>
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex max-w-[16rem] items-center gap-1 truncate text-primary-600 hover:underline"
    >
      <span className="truncate">{children}</span>
      <ExternalLink size={12} className="shrink-0" />
    </a>
  )
}

function OverviewTab({ ad }) {
  const platforms = parsePlatforms(ad.platform)
  const insights  = ad.ai_insights ?? {}
  const firstSeen = ad.first_seen ? fmtDate(ad.first_seen) : (ad.running_since_date ?? fmtDate(ad.captured_at))
  const format    = ad.is_video ? 'Video' : 'Image'

  return (
    <Card noPad>
      <dl className="divide-y divide-slate-100">
        <InfoRow label="Status"><StatusPill status={liveStatusLabel(ad)} /></InfoRow>
        <InfoRow label="Review Status">
          <StatusPill status={REVIEW_STATUS_LABEL[ad.status] ?? ad.status} />
        </InfoRow>
        <InfoRow label="Platform">
          {platforms.length > 0 ? (
            <span className="inline-flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
              {platforms.map((p) => <PlatformIcon key={p} platform={p} size={15} showLabel />)}
            </span>
          ) : null}
        </InfoRow>
        <InfoRow label="First Seen">{firstSeen}</InfoRow>
        <InfoRow label="Last Seen">{fmtDate(ad.last_seen ?? ad.captured_at)}</InfoRow>
        <InfoRow label="Running For">{daysLabel(ad.running_since_days)}</InfoRow>
        <InfoRow label="Estimated Spend"><EstSpend daysRunning={ad.running_since_days} /></InfoRow>
        <InfoRow label="Ad Format">
          {insights.creative_format?.value && insights.creative_format.value !== format
            ? `${format} · ${insights.creative_format.value}`
            : format}
        </InfoRow>
        <InfoRow label="CTA">{ad.cta}</InfoRow>
        <InfoRow label="Variants">{ad.variants ?? 0}</InfoRow>
        <InfoRow label="Captured">{fmtDate(ad.captured_at)}</InfoRow>
        {ad.ad_library_id && <InfoRow label="Ad Library ID">{ad.ad_library_id}</InfoRow>}
        <InfoRow label="Original Ad"><ExtLink href={ad.ad_url}>View on Ad Library</ExtLink></InfoRow>
        <InfoRow label="Landing Page"><ExtLink href={ad.landing_url}>{domainOf(ad.landing_url) ?? ad.landing_url}</ExtLink></InfoRow>
      </dl>
      {ad.notes && (
        <div className="border-t border-slate-100 px-5 py-4">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-text-tertiary">Notes</p>
          <p className="text-sm italic text-text-secondary">{ad.notes}</p>
        </div>
      )}
    </Card>
  )
}

function CopyBlock({ label, value, children, copyable = true }) {
  const copy = () => {
    window.navigator?.clipboard?.writeText(value ?? '')
      .then(() => toast.success(`${label} copied`))
      .catch(() => toast.error('Copy failed'))
  }
  return (
    <div className="px-5 py-4">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-text-tertiary">{label}</p>
        {copyable && value && (
          <button
            type="button"
            onClick={copy}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-text-secondary hover:bg-slate-100 hover:text-text-primary"
          >
            <Copy size={12} /> Copy
          </button>
        )}
      </div>
      {children ?? (value
        ? <p className="whitespace-pre-wrap text-sm leading-relaxed text-text-primary">{value}</p>
        : <p className="text-sm text-text-tertiary">Not captured</p>)}
    </div>
  )
}

function AdCopyTab({ ad }) {
  return (
    <Card noPad>
      <div className="divide-y divide-slate-100">
        <CopyBlock label="Headline" value={ad.headline}>
          {ad.headline
            ? <p className="text-base font-semibold text-text-primary">{ad.headline}</p>
            : null}
        </CopyBlock>
        <CopyBlock label="Primary Text" value={ad.primary_text} />
        {ad.hook_text && <CopyBlock label="Opening Hook" value={ad.hook_text} />}
        <CopyBlock label="Call to Action" value={ad.cta}>
          {ad.cta ? (
            <span className="inline-flex rounded-md bg-primary-600 px-3 py-1 text-xs font-semibold text-white">{ad.cta}</span>
          ) : null}
        </CopyBlock>
        <CopyBlock label="Landing URL" value={ad.landing_url}>
          {ad.landing_url ? (
            <a
              href={ad.landing_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 break-all text-sm text-primary-600 hover:underline"
            >
              <ExternalLink size={12} className="flex-shrink-0" />
              {ad.landing_url}
            </a>
          ) : null}
        </CopyBlock>
      </div>
    </Card>
  )
}

function AnalysisTab({ ad, updateAd, onRerun, isRerunning }) {
  const [evidenceOpen, setEvidenceOpen] = useState(true)
  const insights = ad.ai_insights ?? {}
  const evidence = ad.evidence ?? {}
  const hasInsights = INSIGHT_META.some((m) => insights[m.key])

  return (
    <div className="space-y-4">
      <Card
        title="AI Extracted Insights"
        subtitle="Click any value to correct it."
        headerRight={
          <div className="flex items-center gap-2">
            {hasInsights && insights.overall !== undefined && <ConfidenceBadge score={insights.overall} />}
            <Button variant="outline" size="sm" icon={RotateCcw} loading={isRerunning} onClick={onRerun}>
              {hasInsights ? 'Re-analyze' : 'Analyze'}
            </Button>
          </div>
        }
      >
        {hasInsights ? (
          <div className="space-y-0.5">
            {INSIGHT_META.map((meta) => {
              const data = insights[meta.key]
              if (!data) return null
              return <InsightRow key={meta.key} adId={ad.id} meta={meta} data={data} updateAd={updateAd} />
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center py-8 text-center">
            <BarChart2 size={28} className="mb-2 text-text-tertiary" />
            <p className="text-sm text-text-secondary">No AI analysis yet</p>
            <button type="button" onClick={onRerun} className="mt-2 text-xs font-medium text-primary-600 hover:underline">
              Run analysis →
            </button>
          </div>
        )}

        {(ad.hook_type || ad.angle || ad.offer_type) && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            {ad.hook_type && <HookTypeBadge type={ad.hook_type} />}
            {ad.angle && (
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                {ad.angle}{ad.angle_detail ? ` · ${ad.angle_detail}` : ''}
              </span>
            )}
            {ad.offer_type && <Badge color="indigo">{ad.offer_type}</Badge>}
          </div>
        )}
      </Card>

      <Card
        title="Evidence Used"
        headerRight={
          <button
            type="button"
            onClick={() => setEvidenceOpen((v) => !v)}
            aria-label={evidenceOpen ? 'Collapse evidence' : 'Expand evidence'}
            className="rounded p-0.5 text-text-tertiary hover:text-text-primary"
          >
            {evidenceOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        }
      >
        {evidenceOpen ? (
          <div className="space-y-4">
            <EvidenceRow label="Primary Text" text={evidence.primary_text} />
            <EvidenceRow label="Headline"     text={evidence.headline} />
            <EvidenceRow label="CTA"          text={evidence.cta} />
            <EvidenceRow label="Landing Page" text={evidence.landing_page} />
            <EvidenceRow label="Visual"       text={evidence.visual} />
            {!evidence.primary_text && !evidence.headline && (
              <p className="text-sm text-text-secondary">No evidence recorded yet.</p>
            )}
          </div>
        ) : (
          <p className="text-xs text-text-tertiary">Evidence hidden.</p>
        )}
      </Card>

      <Card title="AI Notes / Reasoning">
        {ad.ai_notes ? (
          <p className="text-sm leading-relaxed text-text-secondary">{ad.ai_notes}</p>
        ) : ad.analysis?.summary ? (
          <div className="space-y-2">
            <p className="text-sm leading-relaxed text-text-secondary">{ad.analysis.summary}</p>
            {(ad.analysis.suggested_angle || ad.analysis.suggested_hook) && (
              <p className="text-xs text-text-tertiary">
                Suggested angle: <strong className="text-text-secondary">{ad.analysis.suggested_angle ?? '—'}</strong>
                {' · '}Suggested hook: <strong className="text-text-secondary">{ad.analysis.suggested_hook ?? '—'}</strong>
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm italic text-text-tertiary">No reasoning recorded. Run AI analysis to generate notes.</p>
        )}
      </Card>
    </div>
  )
}

function PageTab({ ad }) {
  const compRef = ad.competitor ?? {}
  const { data: fetched, isLoading } = useCompetitor(compRef.id)
  // Only trust fetched stats when they belong to this ad's competitor.
  const comp  = fetched && String(fetched.id) === String(compRef.id) ? fetched : null
  const s     = comp?.stats
  const site  = comp?.domain || compRef.domain

  return (
    <Card noPad>
      <div className="flex flex-wrap items-center gap-4 px-5 py-5">
        <CompetitorAvatar name={compRef.name} logo={compRef.logo_url ?? comp?.logo_url} size="xl" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-lg font-bold text-text-primary">{compRef.name ?? 'Unknown competitor'}</p>
            {compRef.tier != null && <Badge color={TIER_COLOR[compRef.tier] ?? 'gray'}>Tier {compRef.tier}</Badge>}
            {comp?.status && <StatusPill status={comp.status} />}
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-text-secondary">
            {site && <ExtLink href={`https://${site.replace(/^https?:\/\//, '')}`}>{domainOf(site) ?? site}</ExtLink>}
            {compRef.region && <span>&middot; {compRef.region}</span>}
            {comp?.priority_tier && <span>&middot; {comp.priority_tier} priority</span>}
          </p>
          {comp?.niches?.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {comp.niches.map((n) => (
                <span key={n} className="rounded-md bg-slate-50 px-1.5 py-0.5 text-[11px] text-text-secondary ring-1 ring-slate-200">
                  {nicheLabel(n)}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {isLoading && compRef.id ? (
        <div className="grid grid-cols-2 gap-3 border-t border-slate-100 px-5 py-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-gray-100" />)}
        </div>
      ) : s ? (
        <dl className="grid grid-cols-2 gap-px border-t border-slate-100 bg-slate-100 sm:grid-cols-4">
          {[
            { label: 'Active ads',    value: s.existing_ads?.toLocaleString() },
            { label: 'Total stored',  value: s.total_ads?.toLocaleString() },
            { label: 'Winning ads',   value: s.winning_ads?.toLocaleString() },
            { label: 'Avg duration',  value: s.avg_duration != null ? `${s.avg_duration} days` : null },
          ].map((m) => (
            <div key={m.label} className="bg-white px-5 py-3">
              <dt className="text-xs text-text-secondary">{m.label}</dt>
              <dd className="mt-0.5 text-base font-bold text-text-primary">{m.value ?? '—'}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-5 py-4">
        {compRef.id && (
          <Button variant="primary" size="sm" icon={ArrowUpRight} to={`/competitors/${compRef.id}`}>
            View competitor
          </Button>
        )}
        {compRef.name && (
          <Button variant="outline" size="sm" to={`/ads?competitor=${encodeURIComponent(compRef.name)}`}>
            Browse their ads
          </Button>
        )}
      </div>
    </Card>
  )
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function AdDetailPage() {
  const { id }    = useParams()
  const navigate  = useNavigate()
  const { data: ad, isLoading } = useAd(id)
  const updateAd  = useUpdateAd()
  const analyzeAd = useAnalyzeAd()
  const [tab, setTab] = useState('overview')

  const isRerunning = analyzeAd.isPending

  const handleRerun = () => {
    analyzeAd.mutate(id, {
      onSuccess: () => toast.success('AI analysis complete'),
      onError:   () => toast.error('Analysis failed — try again'),
    })
  }

  const handleSkip = () => {
    const nextId = String(Number(id) + 1)
    navigate(`/ads/${nextId}`)
  }

  const goBack = () => {
    // react-router stores the history index; fall back to the library on a direct visit.
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1)
    else navigate('/ads')
  }

  const backButton = (
    <button
      type="button"
      onClick={goBack}
      className="inline-flex items-center gap-1.5 rounded-btn border border-border-default bg-white px-3 py-1.5 text-sm font-medium text-text-primary shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
    >
      <ArrowLeft size={15} /> Back
    </button>
  )

  if (isLoading) return <Skeleton />

  if (!ad) {
    return (
      <div className="space-y-5">
        {backButton}
        <EmptyState
          icon={SearchX}
          title="Ad not found"
          description="This ad may have been removed or the ID is invalid."
          action={<Button variant="primary" size="sm" to="/ads">Back to Competitor Ads</Button>}
        />
      </div>
    )
  }

  return (
    <div className="space-y-5 pb-20">
      {backButton}

      <PageHeader
        title="Ad Details"
        subtitle="Full details and performance insights of the selected ad."
        rightSlot={
          <>
            <Button variant="outline" icon={Edit2} to={`/ads/${id}/edit`}>
              Edit Creative
            </Button>
            {ad.ad_url && (
              <Button variant="outline" icon={ExternalLink} href={ad.ad_url} target="_blank" rel="noopener noreferrer">
                View Original Ad
              </Button>
            )}
            <Button variant="primary" icon={RotateCcw} loading={isRerunning} onClick={handleRerun}>
              Re-run AI Analysis
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-5">
        {/* Left: ad preview */}
        <div className="lg:col-span-2">
          <AdPreviewCard ad={ad} />
        </div>

        {/* Right: tabs */}
        <div className="min-w-0 lg:col-span-3">
          <Tabs tabs={TABS} value={tab} onValueChange={setTab} className="mb-4">
            <TabsContent value="overview" className="focus-visible:outline-none">
              <OverviewTab ad={ad} />
            </TabsContent>
            <TabsContent value="copy" className="focus-visible:outline-none">
              <AdCopyTab ad={ad} />
            </TabsContent>
            <TabsContent value="analysis" className="focus-visible:outline-none">
              <AnalysisTab ad={ad} updateAd={updateAd} onRerun={handleRerun} isRerunning={isRerunning} />
            </TabsContent>
            <TabsContent value="page" className="focus-visible:outline-none">
              <PageTab ad={ad} />
            </TabsContent>
          </Tabs>
          {tab !== 'page' && ad.competitor?.id && (
            <p className="mt-3 text-right text-xs text-text-tertiary">
              Ad from{' '}
              <Link to={`/competitors/${ad.competitor.id}`} className="font-medium text-primary-600 hover:underline">
                {ad.competitor.name}
              </Link>
            </p>
          )}
        </div>
      </div>

      <StickyActionBar ad={ad} onSkip={handleSkip} onRerun={handleRerun} isRerunning={isRerunning} />
    </div>
  )
}
