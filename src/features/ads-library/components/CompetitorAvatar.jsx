import { useState } from 'react'
import { cn } from '../../../lib/utils'

// Deterministic colour per name so the same competitor always gets the same circle.
const PALETTE = [
  'bg-primary-600 text-white',
  'bg-slate-800 text-white',
  'bg-rose-500 text-white',
  'bg-emerald-600 text-white',
  'bg-amber-500 text-white',
  'bg-violet-600 text-white',
  'bg-sky-600 text-white',
  'bg-orange-500 text-white',
]

const SIZES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-[11px]',
  md: 'h-9 w-9 text-xs',
  lg: 'h-11 w-11 text-sm',
  xl: 'h-14 w-14 text-base',
}

function initialsOf(name) {
  const parts = String(name ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

function colourFor(name) {
  let h = 0
  for (const ch of String(name ?? '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return PALETTE[h % PALETTE.length]
}

/** Round competitor logo, falling back to coloured initials when there is no logo (or it fails). */
export default function CompetitorAvatar({ name, logo, size = 'md', className }) {
  const [failed, setFailed] = useState(false)
  const sizeCls = SIZES[size] ?? SIZES.md

  if (logo && !failed) {
    return (
      <img
        src={logo}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
        className={cn('shrink-0 rounded-full border border-border-default bg-white object-cover', sizeCls, className)}
      />
    )
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-bold tracking-tight',
        colourFor(name),
        sizeCls,
        className
      )}
    >
      {initialsOf(name)}
    </span>
  )
}
