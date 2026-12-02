import { Fragment } from 'react'
import { useNavigate } from 'react-router-dom'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { MoreHorizontal, Eye, BarChart3, TrendingUp, Megaphone } from 'lucide-react'
import { cn } from '../../../lib/utils'
import { formatCurrency, formatNumber, formatPercent } from '../../../lib/formatters'
import StatusPill from '../../../components/shared/StatusPill'
import PlatformIcon from '../../../components/shared/PlatformIcon'
import AdThumbnail from '../../../components/shared/AdThumbnail'

const HEAD = [
  { key: 'name',     label: 'Campaign Name' },
  { key: 'platform', label: 'Platform' },
  { key: 'status',   label: 'Status' },
  { key: 'spend',    label: 'Spend' },
  { key: 'results',  label: 'Results', title: 'Messaging conversations started' },
  { key: 'cpl',      label: 'CPL',     title: 'Cost per conversation' },
  { key: 'ctr',      label: 'CTR',     title: 'Click-through rate (clicks / impressions)' },
  { key: 'action',   label: 'Action',  align: 'text-center' },
]

const CHECKBOX_CLS = 'h-4 w-4 cursor-pointer rounded border-gray-300 accent-primary-600'
const ITEM_CLS = cn(
  'flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-text-primary outline-none select-none',
  'transition-colors hover:bg-bg-app focus:bg-bg-app'
)

const adStatus = (s) => (s === 'ACTIVE' ? 'Active' : s === 'PAUSED' ? 'Paused' : s ? s.charAt(0) + s.slice(1).toLowerCase() : '—')

function CampaignThumb({ src, name }) {
  if (src) return <AdThumbnail src={src} alt={name} size="xs" className="h-9 w-9 shrink-0 rounded-lg" />
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600" aria-hidden="true">
      <Megaphone size={16} />
    </span>
  )
}

function RowActions({ expanded, onToggleExpand }) {
  const navigate = useNavigate()
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className={cn(
          'inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary outline-none',
          'transition-colors hover:bg-slate-100 hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary-500'
        )}
        aria-label="Campaign actions"
      >
        <MoreHorizontal size={18} className="rotate-90" aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          sideOffset={6}
          align="end"
          className="z-50 min-w-[190px] overflow-hidden rounded-xl border border-border-default bg-white p-1 shadow-card-hover"
        >
          <DropdownMenu.Item className={ITEM_CLS} onSelect={onToggleExpand}>
            <Eye size={15} className="text-text-secondary" aria-hidden="true" />
            {expanded ? 'Hide ads' : 'View ads'}
          </DropdownMenu.Item>
          <DropdownMenu.Item className={ITEM_CLS} onSelect={() => navigate('/facebook/performance')}>
            <TrendingUp size={15} className="text-text-secondary" aria-hidden="true" />
            Open performance
          </DropdownMenu.Item>
          <DropdownMenu.Item className={ITEM_CLS} onSelect={() => navigate('/analytics')}>
            <BarChart3 size={15} className="text-text-secondary" aria-hidden="true" />
            Analytics
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

function CampaignAds({ ads }) {
  const sorted = [...ads].sort((a, b) => (b.spend || 0) - (a.spend || 0))
  return (
    <div className="rounded-xl border border-border-default bg-white">
      <div className="overflow-x-auto">
        <table className="min-w-full text-[13px]">
          <thead>
            <tr className="border-b border-border-default text-left text-xs font-semibold text-slate-500">
              <th className="px-4 py-2.5">Ad</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Spend</th>
              <th className="px-4 py-2.5">Clicks</th>
              <th className="px-4 py-2.5">Conversations</th>
              <th className="px-4 py-2.5">CPL</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sorted.map((ad) => (
              <tr key={ad.id ?? ad.meta_ad_id}>
                <td className="max-w-[320px] px-4 py-2.5">
                  <p className="truncate font-medium text-text-primary" title={ad.name}>{ad.name || 'Untitled ad'}</p>
                  {ad.adset && <p className="truncate text-xs text-text-tertiary">{ad.adset}</p>}
                </td>
                <td className="px-4 py-2.5"><StatusPill status={adStatus(ad.status)} /></td>
                <td className="px-4 py-2.5 tabular-nums">{formatCurrency(ad.spend ?? 0)}</td>
                <td className="px-4 py-2.5 tabular-nums">{formatNumber(ad.clicks ?? 0)}</td>
                <td className="px-4 py-2.5 tabular-nums">{formatNumber(ad.conversations ?? 0)}</td>
                <td className="px-4 py-2.5 tabular-nums">
                  {ad.conversations ? formatCurrency(ad.cost_per_convo ?? ad.spend / ad.conversations) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function SkeletonRows({ cols }) {
  return Array.from({ length: 5 }).map((_, i) => (
    <tr key={i}>
      <td className="px-4 py-3.5"><div className="skeleton h-4 w-4 rounded" /></td>
      <td className="px-4 py-3.5">
        <div className="flex items-center gap-3">
          <div className="skeleton h-9 w-9 rounded-lg" />
          <div className="skeleton h-3.5 w-40 rounded" />
        </div>
      </td>
      {Array.from({ length: cols - 2 }).map((__, j) => (
        <td key={j} className="px-4 py-3.5"><div className="skeleton h-3.5 w-14 rounded" /></td>
      ))}
    </tr>
  ))
}

/**
 * Campaign list for "My Ads". Selection and expansion are keyed by campaign name
 * so they survive filtering and paging.
 */
export default function CampaignsTable({
  rows,
  loading,
  selected,
  onToggle,
  onToggleAll,
  expanded,
  onToggleExpand,
  empty,
}) {
  const colCount = HEAD.length + 1
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.name))
  const someSelected = !allSelected && rows.some((r) => selected.has(r.name))

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="border-y border-border-default bg-slate-50/80 text-left">
            <th className="w-12 px-4 py-3">
              <input
                type="checkbox"
                aria-label="Select all campaigns on this page"
                className={CHECKBOX_CLS}
                checked={allSelected}
                disabled={loading || rows.length === 0}
                ref={(el) => { if (el) el.indeterminate = someSelected }}
                onChange={onToggleAll}
              />
            </th>
            {HEAD.map((h) => (
              <th
                key={h.key}
                scope="col"
                title={h.title}
                className={cn('whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-600', h.align)}
              >
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border-default">
          {loading ? (
            <SkeletonRows cols={colCount} />
          ) : rows.length === 0 ? (
            <tr><td colSpan={colCount} className="p-0">{empty}</td></tr>
          ) : (
            rows.map((c) => {
              const isSelected = selected.has(c.name)
              const isExpanded = expanded.has(c.name)
              return (
                <Fragment key={c.name}>
                  <tr className={cn('transition-colors', isSelected ? 'bg-primary-50' : 'hover:bg-primary-50/40')}>
                    <td className="w-12 px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Select ${c.name}`}
                        className={CHECKBOX_CLS}
                        checked={isSelected}
                        onChange={() => onToggle(c.name)}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex min-w-[220px] items-center gap-3">
                        <CampaignThumb src={c.thumbnail_url} name={c.name} />
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onToggleExpand(c.name)}
                            className="block max-w-[280px] truncate text-left text-[13px] font-semibold text-text-primary hover:text-primary-600"
                            title={c.name}
                            aria-expanded={isExpanded}
                          >
                            {c.name}
                          </button>
                          <p className="text-xs text-text-tertiary">
                            {c.ads.length} {c.ads.length === 1 ? 'ad' : 'ads'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span title="Meta (Facebook & Instagram placements)">
                        <PlatformIcon platform="Facebook" size={20} />
                      </span>
                    </td>
                    <td className="px-4 py-3"><StatusPill status={c.status} /></td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums text-text-primary">{formatCurrency(c.spend)}</td>
                    <td className="px-4 py-3 tabular-nums text-text-primary">{formatNumber(c.results)}</td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums text-text-primary">{c.cpl == null ? '—' : formatCurrency(c.cpl)}</td>
                    <td className="px-4 py-3 tabular-nums text-text-primary">{c.ctr == null ? '—' : formatPercent(c.ctr, 2)}</td>
                    <td className="px-4 py-3 text-center">
                      <RowActions expanded={isExpanded} onToggleExpand={() => onToggleExpand(c.name)} />
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr className="bg-slate-50/70">
                      <td colSpan={colCount} className="px-4 pb-4 pt-2 sm:pl-16">
                        <CampaignAds ads={c.ads} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })
          )}
        </tbody>
      </table>
    </div>
  )
}
