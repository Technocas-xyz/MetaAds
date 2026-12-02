import { describe, it, expect } from 'vitest'
import {
  customPreset, parseCustomPreset, customRangeDays, datePresetLabel, toISODate,
} from '../../../lib/datePresets'
import { compareLabelFor } from '../../../features/analytics/metrics'

describe('datePresets', () => {
  it('labels Today and the fixed presets', () => {
    expect(datePresetLabel('today')).toBe('Today')
    expect(datePresetLabel('last_30d')).toBe('Last 30 Days')
    expect(datePresetLabel('nonsense')).toBe('Lifetime')
  })

  it('round-trips a custom range and orders the dates', () => {
    expect(customPreset('2026-11-20', '2026-11-10')).toBe('custom:2026-11-10:2026-11-20')
    expect(parseCustomPreset('custom:2026-11-10:2026-11-20')).toEqual({ from: '2026-11-10', to: '2026-11-20' })
    expect(parseCustomPreset('last_7d')).toBeNull()
    expect(parseCustomPreset('custom:bad:2026-11-20')).toBeNull()
  })

  it('counts custom days inclusively', () => {
    expect(customRangeDays({ from: '2026-11-10', to: '2026-11-20' })).toBe(11)
    expect(customRangeDays({ from: '2026-11-10', to: '2026-11-10' })).toBe(1)
  })

  it('labels custom ranges readably', () => {
    expect(datePresetLabel('custom:2026-11-10:2026-11-20')).toBe('Nov 10 – Nov 20, 2026')
    expect(datePresetLabel('custom:2025-12-28:2026-01-03')).toBe('Dec 28, 2025 – Jan 3, 2026')
    expect(datePresetLabel('custom:2026-11-10:2026-11-10')).toBe('Nov 10, 2026')
  })

  it('formats local dates as YYYY-MM-DD', () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05')
  })

  it('describes the comparison period', () => {
    expect(compareLabelFor('today')).toBe('vs yesterday')
    expect(compareLabelFor('custom:2026-11-10:2026-11-20')).toBe('vs the previous 11 days')
    expect(compareLabelFor('custom:2026-11-10:2026-11-10')).toBe('vs the day before')
  })
})
