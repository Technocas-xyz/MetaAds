import { useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { ChevronDown, ChevronRight, Search } from 'lucide-react'
import { cn } from '../../../lib/utils'

/**
 * Pick whole campaigns (every ad in them, including ads added later) or
 * individual ads inside a campaign.
 */
export default function CampaignPicker({ campaigns, campaignIds, adIds, onChange, disabled }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(() => new Set())
  const term = q.trim().toLowerCase()
  const shown = campaigns.filter((c) => !term
    || c.name.toLowerCase().includes(term) || c.ads.some((a) => a.name.toLowerCase().includes(term)))

  const toggleCampaign = (c) => {
    const on = campaignIds.includes(c.id)
    const adsOfC = c.ads.map((a) => a.id)
    onChange({
      campaign_ids: on ? campaignIds.filter((id) => id !== c.id) : [...campaignIds, c.id],
      ad_ids: adIds.filter((id) => !adsOfC.includes(id)),
    })
  }
  const toggleAd = (c, a) => {
    if (campaignIds.includes(c.id)) {
      // Switch from "whole campaign" to "every ad except this one".
      onChange({
        campaign_ids: campaignIds.filter((id) => id !== c.id),
        ad_ids: [...adIds, ...c.ads.filter((x) => x.id !== a.id).map((x) => x.id)],
      })
      return
    }
    onChange({ campaign_ids: campaignIds, ad_ids: adIds.includes(a.id) ? adIds.filter((id) => id !== a.id) : [...adIds, a.id] })
  }
  const toggleOpen = (id) => setOpen((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })

  const count = campaignIds.length + adIds.length
  const summary = count === 0
    ? 'Choose campaigns or ads'
    : [campaignIds.length && `${campaignIds.length} campaign${campaignIds.length > 1 ? 's' : ''}`,
      adIds.length && `${adIds.length} ad${adIds.length > 1 ? 's' : ''}`].filter(Boolean).join(' + ') + ' selected'

  return (
    <Popover.Root>
      <Popover.Trigger
        disabled={disabled}
        className="mt-2.5 flex h-10 w-full items-center justify-between rounded-xl border border-border-default bg-white px-3 text-left text-[13px] text-text-primary hover:bg-slate-50 disabled:opacity-60"
      >
        <span className={cn(count === 0 && 'text-text-tertiary')}>{summary}</span>
        <ChevronDown size={16} className="text-text-secondary" aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="z-50 w-[var(--radix-popover-trigger-width)] min-w-[320px] rounded-xl border border-border-default bg-white p-2 shadow-card-hover"
        >
          <label className="relative mb-2 block">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-tertiary" aria-hidden="true" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search campaigns or ads"
              aria-label="Search campaigns or ads"
              className="h-9 w-full rounded-lg border border-border-default pl-8 pr-2 text-[13px] outline-none focus:border-primary-500"
            />
          </label>
          <ul className="max-h-72 overflow-y-auto">
            {shown.length === 0 && (
              <li className="px-2 py-6 text-center text-xs text-text-secondary">
                {campaigns.length ? 'No matches' : 'No campaigns yet. Sync your Meta ads first (My Ads › Sync).'}
              </li>
            )}
            {shown.map((c) => {
              const whole = campaignIds.includes(c.id)
              const some = !whole && c.ads.some((a) => adIds.includes(a.id))
              const expanded = open.has(c.id) || !!term
              return (
                <li key={c.id}>
                  <div className="flex items-center gap-2 rounded-lg px-1.5 py-1.5 hover:bg-bg-app">
                    <button
                      type="button"
                      onClick={() => toggleOpen(c.id)}
                      aria-label={`${expanded ? 'Hide' : 'Show'} ads in ${c.name}`}
                      className="rounded p-0.5 text-text-secondary"
                    >
                      {expanded ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
                    </button>
                    <label className="flex flex-1 cursor-pointer items-center gap-2 text-[13px] font-medium text-text-primary">
                      <input
                        type="checkbox"
                        checked={whole}
                        ref={(el) => { if (el) el.indeterminate = some }}
                        onChange={() => toggleCampaign(c)}
                        className="h-4 w-4 accent-primary-600"
                      />
                      <span className="flex-1 truncate">{c.name}</span>
                      {!c.active && <span className="rounded bg-slate-100 px-1.5 text-[10px] text-text-secondary">Inactive</span>}
                    </label>
                  </div>
                  {expanded && (
                    <ul className="pb-1 pl-9">
                      {c.ads.map((a) => (
                        <li key={a.id}>
                          <label className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-[12px] text-text-primary hover:bg-bg-app">
                            <input
                              type="checkbox"
                              checked={whole || adIds.includes(a.id)}
                              onChange={() => toggleAd(c, a)}
                              className="h-3.5 w-3.5 accent-primary-600"
                            />
                            <span className="truncate">{a.name}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
