import { useEffect, useSyncExternalStore } from 'react'
import useUIStore from '../store/useUIStore'

// Theme: 'light' | 'dark' | 'system' (follow the computer's setting).
// index.html applies the saved theme before the first paint so the page
// never flashes white when dark mode is on.

const query = () => window.matchMedia('(prefers-color-scheme: dark)')

function subscribeSystem(cb) {
  const mq = query()
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

const systemPrefersDark = () => query().matches

/** The theme actually shown: 'light' or 'dark'. */
export function useResolvedTheme() {
  const theme = useUIStore((s) => s.theme)
  const systemDark = useSyncExternalStore(subscribeSystem, systemPrefersDark, () => false)
  return theme === 'system' ? (systemDark ? 'dark' : 'light') : theme === 'dark' ? 'dark' : 'light'
}

/** Keeps <html class="dark"> in sync with the setting. Mount once at the app root. */
export function useApplyTheme() {
  const resolved = useResolvedTheme()
  useEffect(() => {
    const root = window.document.documentElement
    if (root.classList.contains('dark') === (resolved === 'dark')) return
    // Animate colour changes only for the switch itself, not on page load.
    root.classList.add('theme-transition')
    root.classList.toggle('dark', resolved === 'dark')
    const meta = window.document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', resolved === 'dark' ? '#0B1220' : '#0F172A')
    const t = window.setTimeout(() => root.classList.remove('theme-transition'), 250)
    return () => window.clearTimeout(t)
  }, [resolved])
}

export const THEME_OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]
