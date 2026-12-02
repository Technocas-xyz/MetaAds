import { Link, useNavigate } from 'react-router-dom'
import {
  Eye, BarChart2, MoreHorizontal, ArrowDownRight, Users2,
} from 'lucide-react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import Pagination from '../../../components/ui/Pagination'
import StatusPill from '../../../components/shared/StatusPill'
import { cn } from '../../../lib/utils'
import { nicheLabel } from '../../../lib/constants'
import CompetitorAvatar from '../../ads-library/components/CompetitorAvatar'
import { domainOf, fmtDate } from '../../ads-library/components/adMeta'

const PAGE_SIZES = [7, 10, 25, 50]

const fmtNum = (n) => (n == null ? '—' : Number(n).toLocaleString())

function siteHref(domain) {
  if (!domain) return null
  return `https://${String(domain).replace(/^https?:\/\//i, '')}`
}

function subLine(c) {
  const parts = []
  if (c.priority_tier) parts.push(`${c.priority_tier} priority`)
  if (c.niches?.length) parts.push(c.niches.map(nicheLabel).join(', '))
  return parts.join(' · ')
}

/**
 * Share of a competitor's stored ads that Meta no longer shows. Stands in for
 * the mockup's "Change" pill: the API has no period-over-period trend yet
 * (total_ads_trend is always 0 server-side), so we show a real ratio instead.
 */
function RemovedPill({ stats }) {
  const total = stats?.total_ads ?? 0
  if (!total) return <span className="text-xs text-text-tertiary">—</span>
  const pct = stats.removed_ads_pct ?? 0
  const none = !stats.removed_ads
  return (
    <span
      title={`${fmtNum(stats.removed_ads)} of ${fmtNum(total)} stored ads were taken down`}
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold',
        none ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'
      )}
    >
      {!none && <ArrowDownRight size={12} aria-hidden="true" />}
      {pct}%
    </span>
  )
}

// ── Skeletons ──────────────────────────────────────────────────────────────────
function RowSkeleton({ cols }) {
  return (
    <tr className="border-b border-slate-100">
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i} className="px-4 py-3.5">
          <div className={cn('h-3.5 animate-pulse rounded bg-gray-200', i === 1 ? 'w-40' : i === 0 ? 'w-4' : 'w-16')} />
        </td>
      ))}
    </tr>
  )
}

// ── Actions dropdown ────────────────────────────────────────────────────────────
function ActionsMenu({ competitor }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          aria-label={`More actions for ${competitor.name}`}
          className="rounded-md p-1 text-text-tertiary hover:bg-gray-100 hover:text-text-primary focus-visible:outline-none"
        >
          <MoreHorizontal size={16} />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className="z-50 min-w-[148px] rounded-card border border-border-default bg-white p-1.5 shadow-lg"
        >
          <DropdownMenu.Item asChild>
            <Link
              to={`/competitors/${competitor.id}`}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-text-primary outline-none hover:bg-gray-50"
            >
              <Eye size={14} className="text-text-secondary" /> View details
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild>
            <Link
              to={`/competitors/${competitor.id}#analytics`}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-text-primary outline-none hover:bg-gray-50"
            >
              <BarChart2 size={14} className="text-text-secondary" /> Analytics
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild>
            <Link
              to={`/ads?competitor=${encodeURIComponent(competitor.name)}`}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-text-primary outline-none hover:bg-gray-50"
            >
              <Users2 size={14} className="text-text-secondary" /> Browse ads
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-gray-100" />
          <DropdownMenu.Item className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-danger-600 outline-none hover:bg-danger-50">
            Remove
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

// ── Desktop table row ──────────────────────────────────────────────────────────
function TableRow({ competitor, selected, onSelect }) {
  const navigate = useNavigate()
  const s = competitor.stats ?? {}
  const site = domainOf(competitor.domain) ?? competitor.domain

  return (
    <tr
      onClick={() => navigate(`/competitors/${competitor.id}`)}
      className={cn(
        'cursor-pointer border-b border-slate-100 transition-colors last:border-0',
        selected ? 'bg-primary-50/50' : 'hover:bg-slate-50/70'
      )}
    >
      {/* Select */}
      <td className="w-10 px-4 py-3" onClick={(e) => e.stopPropagation()}>
        <input
          type="checkbox"
          checked={selected}
          onChange={() => onSelect(competitor.id)}
          aria-label={`Select ${competitor.name}`}
          className="h-4 w-4 cursor-pointer rounded border-gray-300 text-primary-600 focus:ring-primary-500"
        />
      </td>

      {/* Competitor */}
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <CompetitorAvatar name={competitor.name} logo={competitor.logo_url} size="md" />
          <div className="min-w-0">
            <Link
              to={`/competitors/${competitor.id}`}
              onClick={(e) => e.stopPropagation()}
              className="block truncate text-sm font-semibold text-text-primary hover:text-primary-600"
            >
              {competitor.name}
            </Link>
            {subLine(competitor) && (
              <p className="max-w-[16rem] truncate text-xs text-text-tertiary" title={subLine(competitor)}>
                {subLine(competitor)}
              </p>
            )}
          </div>
        </div>
      </td>

      {/* Website */}
      <td className="px-4 py-3">
        {site ? (
          <a
            href={siteHref(competitor.domain)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-sm font-medium text-primary-600 hover:underline"
          >
            {site}
          </a>
        ) : <span className="text-sm text-text-tertiary">—</span>}
      </td>

      {/* Active Ads */}
      <td className="px-4 py-3" title="Ads collected by our system that are still running">
        <p className="text-sm font-semibold text-text-primary">{fmtNum(s.existing_ads)}</p>
        <p className="whitespace-nowrap text-xs text-text-tertiary">of {fmtNum(s.total_ads)} stored</p>
      </td>

      {/* Meta Available */}
      <td className="px-4 py-3">
        {s.meta_available_ads != null ? (
          <>
            <p className="text-sm font-semibold text-text-primary">{fmtNum(s.meta_available_ads)}</p>
            {s.meta_available_checked_at && (
              <p className="whitespace-nowrap text-xs text-text-tertiary" title={new Date(s.meta_available_checked_at).toLocaleString()}>
                as of {fmtDate(s.meta_available_checked_at)}
              </p>
            )}
          </>
        ) : (
          <span className="text-xs text-text-tertiary">Not scanned</span>
        )}
      </td>

      {/* Winning */}
      <td className="px-4 py-3">
        <p className="text-sm font-semibold text-text-primary">{fmtNum(s.winning_ads)}</p>
        <p className="whitespace-nowrap text-xs text-text-tertiary">{s.winning_ads_pct ?? 0}% of active</p>
      </td>

      {/* Removed (stands in for "Change") */}
      <td className="px-4 py-3">
        <RemovedPill stats={s} />
      </td>

      {/* Avg Duration */}
      <td className="hidden px-4 py-3 xl:table-cell">
        <p className="text-sm font-medium text-text-primary">{s.avg_duration != null ? `${s.avg_duration}d` : '—'}</p>
        <p className="whitespace-nowrap text-xs text-text-tertiary">{fmtNum(s.running_7_plus)} running 7d+</p>
      </td>

      {/* Status */}
      <td className="hidden px-4 py-3 lg:table-cell">
        {competitor.status ? <StatusPill status={competitor.status} /> : <span className="text-xs text-text-tertiary">—</span>}
      </td>

      {/* Last Activity */}
      <td className="hidden px-4 py-3 2xl:table-cell">
        <p className="whitespace-nowrap text-xs font-medium text-text-primary">{fmtDate(s.last_activity)}</p>
      </td>

      {/* Actions */}
      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-end gap-1">
          <Link
            to={`/competitors/${competitor.id}`}
            aria-label="View details"
            title="View details"
            className="rounded-md p-1 text-text-tertiary hover:bg-gray-100 hover:text-text-primary"
          >
            <Eye size={15} />
          </Link>
          <Link
            to={`/competitors/${competitor.id}#analytics`}
            aria-label="Analytics"
            title="Analytics"
            className="rounded-md p-1 text-text-tertiary hover:bg-gray-100 hover:text-text-primary"
          >
            <BarChart2 size={15} />
          </Link>
          <ActionsMenu competitor={competitor} />
        </div>
      </td>
    </tr>
  )
}

// ── Mobile card ────────────────────────────────────────────────────────────────
function MobileCard({ competitor, selected, onSelect }) {
  const s = competitor.stats ?? {}
  return (
    <div className={cn(
      'rounded-card border bg-white p-4 shadow-card',
      selected ? 'border-primary-300' : 'border-border-default'
    )}>
      <div className="flex gap-3">
        <input
          type="checkbox"
          checked={selected}
          onChange={() => onSelect(competitor.id)}
          aria-label={`Select ${competitor.name}`}
          className="mt-2.5 h-4 w-4 shrink-0 cursor-pointer rounded border-gray-300 text-primary-600 focus:ring-primary-500"
        />
        <CompetitorAvatar name={competitor.name} logo={competitor.logo_url} size="lg" />
        <Link to={`/competitors/${competitor.id}`} className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-text-primary">{competitor.name}</p>
              <p className="truncate text-xs text-primary-600">{domainOf(competitor.domain) ?? competitor.domain}</p>
            </div>
            <RemovedPill stats={s} />
          </div>
          {subLine(competitor) && <p className="mt-1 truncate text-xs text-text-tertiary">{subLine(competitor)}</p>}
          <div className="mt-3 grid grid-cols-3 gap-3 border-t border-slate-100 pt-2.5">
            <div>
              <p className="text-[11px] text-text-tertiary">Active ads</p>
              <p className="text-sm font-semibold text-text-primary">{fmtNum(s.existing_ads)}</p>
            </div>
            <div>
              <p className="text-[11px] text-text-tertiary">Meta available</p>
              <p className="text-sm font-semibold text-text-primary">{fmtNum(s.meta_available_ads)}</p>
            </div>
            <div>
              <p className="text-[11px] text-text-tertiary">Winning</p>
              <p className="text-sm font-semibold text-text-primary">{fmtNum(s.winning_ads)}</p>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-text-tertiary">Last activity: {fmtDate(s.last_activity)}</p>
        </Link>
      </div>
    </div>
  )
}

// ── Column headers ─────────────────────────────────────────────────────────────
const columnsFor = (winningDays) => [
  { label: 'Competitor',     cls: '' },
  { label: 'Website',        cls: '' },
  { label: 'Active Ads',     cls: '', title: 'Ads collected by our system that are still running' },
  { label: 'Meta Available', cls: '', title: "Ads Meta's Ad Library shows for this advertiser right now (its ~results count), from the last scan" },
  { label: `Winning (${winningDays}d+)`, cls: '', title: `Still active after at least ${winningDays} days` },
  { label: 'Removed',        cls: '', title: 'Share of stored ads that are no longer on Meta' },
  { label: 'Avg Duration',   cls: 'hidden xl:table-cell' },
  { label: 'Status',         cls: 'hidden lg:table-cell' },
  { label: 'Last Activity',  cls: 'hidden 2xl:table-cell' },
  { label: '',               cls: 'text-right' },
]

// ── Main export ────────────────────────────────────────────────────────────────
export default function CompetitorsTable({
  competitors,
  isLoading,
  page,
  perPage,
  total,
  winningDays = 30,
  onPage,
  onPerPage,
  selectedIds = new Set(),
  onSelectOne,
  onSelectPage,
  emptyState,
}) {
  const COLUMNS = columnsFor(winningDays)
  const rows = competitors ?? []
  const allSelected  = rows.length > 0 && rows.every((c) => selectedIds.has(c.id))
  const someSelected = !allSelected && rows.some((c) => selectedIds.has(c.id))

  const header = (
    <thead>
      <tr className="border-b border-slate-100 bg-slate-50/80">
        <th className="w-10 px-4 py-3">
          <input
            type="checkbox"
            checked={allSelected}
            disabled={isLoading || rows.length === 0}
            ref={(el) => { if (el) el.indeterminate = someSelected }}
            onChange={() => onSelectPage?.(rows.map((c) => c.id), !allSelected)}
            aria-label="Select all on this page"
            className="h-4 w-4 cursor-pointer rounded border-gray-300 text-primary-600 focus:ring-primary-500"
          />
        </th>
        {COLUMNS.map((c, i) => (
          <th
            key={i}
            title={c.title}
            className={cn('whitespace-nowrap px-4 py-3 text-left text-xs font-semibold text-text-secondary', c.cls)}
          >
            {c.label}
          </th>
        ))}
      </tr>
    </thead>
  )

  return (
    <div className="overflow-hidden rounded-card border border-border-default bg-white shadow-card">
      {/* Loading */}
      {isLoading && (
        <div className="overflow-x-auto">
          <table className="w-full">
            {header}
            <tbody>
              {Array.from({ length: 5 }).map((_, i) => <RowSkeleton key={i} cols={7} />)}
            </tbody>
          </table>
        </div>
      )}

      {/* Empty */}
      {!isLoading && rows.length === 0 && (
        emptyState ?? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <p className="text-sm font-semibold text-text-primary">No competitors found</p>
            <p className="mt-1 text-xs text-text-secondary">Try adjusting your filters</p>
          </div>
        )
      )}

      {/* Data */}
      {!isLoading && rows.length > 0 && (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full">
              {header}
              <tbody>
                {rows.map((c) => (
                  <TableRow
                    key={c.id}
                    competitor={c}
                    selected={selectedIds.has(c.id)}
                    onSelect={onSelectOne}
                  />
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 p-4 md:hidden">
            {rows.map((c) => (
              <MobileCard key={c.id} competitor={c} selected={selectedIds.has(c.id)} onSelect={onSelectOne} />
            ))}
          </div>

          <Pagination
            page={page}
            perPage={perPage}
            total={total}
            onPage={onPage}
            onPerPage={onPerPage}
            pageSizeOptions={PAGE_SIZES}
            className="border-t border-slate-100 px-4 py-3"
          />
        </>
      )}
    </div>
  )
}
