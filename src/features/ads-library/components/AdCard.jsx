import { useState } from 'react'
import { Clock, Tag, Sparkles, Play, ImageOff, Layers } from 'lucide-react'
import PlatformIcon from '../../../components/shared/PlatformIcon'
import { cn } from '../../../lib/utils'
import CompetitorAvatar from './CompetitorAvatar'
import { parsePlatforms, isAdLive, liveStatusLabel, startedAgo, analysisStatusOf } from './adMeta'

/** Creative image with a neutral placeholder when the URL is missing or broken. */
export function AdCreative({ ad, className, imgClassName }) {
  const [failed, setFailed] = useState(false)
  const src = ad?.media_url

  return (
    <div className={cn('relative overflow-hidden bg-gray-100', className)}>
      {src && !failed ? (
        <img
          src={src}
          alt={ad?.headline ?? ''}
          loading="lazy"
          onError={() => setFailed(true)}
          className={cn('h-full w-full object-cover transition-transform duration-300', imgClassName)}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-text-tertiary">
          <ImageOff size={26} aria-hidden="true" />
          <span className="text-xs">No creative captured</span>
        </div>
      )}
      {ad?.is_video && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 shadow-md">
            <Play size={18} className="ml-0.5 fill-primary-600 text-primary-600" />
          </span>
        </div>
      )}
    </div>
  )
}

function Stat({ icon: Icon, label, title }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1" title={title}>
      <Icon size={13} className="shrink-0 text-text-tertiary" aria-hidden="true" />
      <span className="truncate">{label}</span>
    </span>
  )
}

export function AdCardSkeleton() {
  return (
    <div className="animate-pulse rounded-card border border-border-default bg-white p-3 shadow-card">
      <div className="flex items-center gap-2.5">
        <div className="h-9 w-9 rounded-full bg-gray-200" />
        <div className="flex-1 space-y-1.5">
          <div className="h-3.5 w-28 rounded bg-gray-200" />
          <div className="h-3 w-36 rounded bg-gray-100" />
        </div>
      </div>
      <div className="mt-3 aspect-[4/3] rounded-lg bg-gray-100" />
      <div className="mt-3 flex items-center justify-between">
        <div className="h-4 w-12 rounded bg-gray-200" />
        <div className="h-3 w-28 rounded bg-gray-100" />
      </div>
    </div>
  )
}

/**
 * Grid card for one competitor ad (mockup screen 3). Stats are real fields:
 * days running, hook type, AI confidence (only when the ad has been analysed).
 */
export default function AdCard({ ad, selected = false, onSelect, onPreview }) {
  const live      = isAdLive(ad)
  const platforms = parsePlatforms(ad.platform)
  const analyzed  = analysisStatusOf(ad) === 'analyzed'
  const days      = ad.running_since_days
  const open      = () => onPreview?.(ad)

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open() }
      }}
      aria-label={`Preview ad from ${ad.competitor?.name ?? 'competitor'}`}
      className={cn(
        'group relative flex cursor-pointer flex-col rounded-card border bg-white p-3 shadow-card',
        'transition-[box-shadow,border-color,transform] duration-150 hover:-translate-y-0.5 hover:shadow-card-hover',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
        selected ? 'border-primary-400 ring-1 ring-primary-300' : 'border-border-default'
      )}
    >
      {/* Header */}
      <div className="flex items-center gap-2.5">
        <CompetitorAvatar name={ad.competitor?.name} logo={ad.competitor?.logo_url} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-text-primary">{ad.competitor?.name ?? 'Unknown competitor'}</p>
          <p className="flex items-center gap-1 truncate text-xs text-text-secondary">
            <span
              aria-hidden="true"
              className={cn('h-1.5 w-1.5 shrink-0 rounded-full', live ? 'bg-success-500' : 'bg-gray-400')}
            />
            <span className={cn('font-medium', live ? 'text-success-700' : 'text-text-secondary')}>
              {liveStatusLabel(ad)}
            </span>
            {startedAgo(days) && <span className="truncate">&bull; {startedAgo(days)}</span>}
          </p>
        </div>
        {onSelect && (
          <input
            type="checkbox"
            checked={selected}
            onClick={(e) => e.stopPropagation()}
            onChange={() => onSelect(ad.id)}
            aria-label="Select ad"
            className={cn(
              'h-4 w-4 shrink-0 cursor-pointer rounded border-gray-300 text-primary-600 focus:ring-primary-500',
              'transition-opacity',
              selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
            )}
          />
        )}
      </div>

      {/* Creative */}
      <AdCreative
        ad={ad}
        className="mt-3 aspect-[4/3] rounded-lg"
        imgClassName="group-hover:scale-[1.02]"
      />

      {/* Footer */}
      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex shrink-0 items-center gap-1">
          {platforms.length > 0
            ? platforms.slice(0, 3).map((p) => (
                <span key={p} title={p}><PlatformIcon platform={p} size={16} /></span>
              ))
            : <PlatformIcon platform="Other" size={16} />}
        </div>
        <div className="flex min-w-0 items-center gap-3 text-xs font-medium text-text-secondary">
          <Stat icon={Clock} label={`${days ?? 0}d`} title={`Running ${days ?? 0} days`} />
          {ad.hook_type && <Stat icon={Tag} label={ad.hook_type} title="Hook type" />}
          {analyzed && ad.confidence_score != null ? (
            <Stat icon={Sparkles} label={`${Math.round(ad.confidence_score)}%`} title="AI confidence" />
          ) : ad.variants > 1 ? (
            <Stat icon={Layers} label={ad.variants} title={`${ad.variants} variants`} />
          ) : null}
        </div>
      </div>
    </article>
  )
}
