/**
 * Light and dark colour themes for Tailwind.
 *
 * Every Tailwind colour (gray-500, primary-600, green-100, ...) points at a CSS
 * variable. :root holds the light values (identical to the original design)
 * and .dark holds the dark values, so adding class="dark" to <html> switches
 * the whole app without touching each component.
 *
 * Two variable families, because one shade plays different roles:
 *   --fg-*  text, icons, fills, rings   (dark: dark shades become light)
 *   --bg-*  backgrounds, borders        (dark: light tints become dark tints,
 *                                         solid dark fills stay dark)
 * e.g. "bg-green-100 text-green-700" turns into a dark green chip with light
 * green text, and "bg-gray-900 text-white" tooltips stay dark.
 */
import colors from 'tailwindcss/colors'

const SHADES = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950']

const PRIMARY = {
  50: '#EFF5FF', 100: '#DCE8FE', 200: '#BFD5FE', 300: '#93B8FD', 400: '#5F93F9',
  500: '#3570F4', 600: '#1F5AE8', 700: '#1A47C9', 800: '#1B3CA3', 900: '#1C3681', 950: '#14234F',
}

const NEUTRALS = ['slate', 'gray', 'zinc', 'neutral', 'stone']
const HUES = ['red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky',
  'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose']

const PALETTES = {
  ...Object.fromEntries([...NEUTRALS, ...HUES].map((n) => [n, colors[n]])),
  primary: PRIMARY,
  success: colors.green,
  warning: colors.amber,
  danger: colors.red,
}

// Dark surfaces
const DARK = {
  app: '#0B1220', sidebar: '#0E1627', card: '#111A2E',
  text: '#E6EBF2', textSecondary: '#9AA8BC', textTertiary: '#6B7A90', border: '#24304A',
}

// Neutral scales for dark mode (shared by slate/gray/zinc/neutral/stone)
const DARK_NEUTRAL_FG = {
  50: '#F8FAFC', 100: '#F1F5F9', 200: '#E2E8F0', 300: '#556378', 400: '#6B7A90',
  500: '#8391A7', 600: '#A3B0C2', 700: '#C3CCD9', 800: '#DCE2EA', 900: '#EEF2F7', 950: '#F8FAFC',
}
const DARK_NEUTRAL_BG = {
  50: '#162036', 100: '#1B2740', 200: '#24304A', 300: '#33405C', 400: '#4A5873',
  500: '#64748B', 600: '#7B889C', 700: '#334155', 800: '#1E293B', 900: '#273449', 950: '#0B1220',
}

// ── colour maths ────────────────────────────────────────────────────────────
const toRgb = (hex) => {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const mix = (a, b, t) => toRgb(a).map((v, i) => Math.round(v * t + toRgb(b)[i] * (1 - t)))
const triplet = (v) => (Array.isArray(v) ? v : toRgb(v)).join(' ')

function darkHue(p) {
  const fg = {}
  const bg = {}
  for (const s of SHADES) {
    const own = p[s] ?? p['900']
    // Text: dark shades flip to their light counterparts, mid shades brighten a little.
    fg[s] = { 600: p['400'], 700: p['300'], 800: p['200'], 900: p['100'], 950: p['50'] }[s] ?? own
    // Backgrounds: pale tints become dark tints of the hue; strong fills stay.
    const tint = { 50: 0.12, 100: 0.18, 200: 0.26, 300: 0.4 }[s]
    bg[s] = tint ? mix(p['500'], DARK.card, tint) : own
  }
  return { fg, bg }
}

// ── variables ───────────────────────────────────────────────────────────────
const light = {
  '--surface-white': triplet('#FFFFFF'),
  '--bg-app': triplet('#F4F7FC'),
  '--bg-sidebar': triplet('#FFFFFF'),
  '--bg-card': triplet('#FFFFFF'),
  '--text-primary': triplet('#0F172A'),
  '--text-secondary': triplet('#64748B'),
  '--text-tertiary': triplet('#94A3B8'),
  '--border-default': triplet('#E6EAF2'),
}
const dark = {
  '--surface-white': triplet(DARK.card),
  '--bg-app': triplet(DARK.app),
  '--bg-sidebar': triplet(DARK.sidebar),
  '--bg-card': triplet(DARK.card),
  '--text-primary': triplet(DARK.text),
  '--text-secondary': triplet(DARK.textSecondary),
  '--text-tertiary': triplet(DARK.textTertiary),
  '--border-default': triplet(DARK.border),
}

for (const [name, p] of Object.entries(PALETTES)) {
  const isNeutral = NEUTRALS.includes(name)
  const d = isNeutral ? { fg: DARK_NEUTRAL_FG, bg: DARK_NEUTRAL_BG } : darkHue(p)
  for (const s of SHADES) {
    const own = p[s] ?? p['900']
    light[`--fg-${name}-${s}`] = triplet(own)
    light[`--bg-${name}-${s}`] = triplet(own)
    dark[`--fg-${name}-${s}`] = triplet(d.fg[s])
    dark[`--bg-${name}-${s}`] = triplet(d.bg[s])
  }
}

export const themeVariables = {
  ':root': { ...light, 'color-scheme': 'light' },
  '.dark': { ...dark, 'color-scheme': 'dark' },
}

// ── Tailwind colour objects ─────────────────────────────────────────────────
const v = (name) => `rgb(var(${name}) / <alpha-value>)`
const palettes = (family) => Object.fromEntries(Object.keys(PALETTES).map((name) => [
  name, Object.fromEntries(SHADES.map((s) => [s, v(`--${family}-${name}-${s}`)])),
]))

const semantic = {
  bg: { app: v('--bg-app'), sidebar: v('--bg-sidebar'), card: v('--bg-card') },
  text: { primary: v('--text-primary'), secondary: v('--text-secondary'), tertiary: v('--text-tertiary') },
  border: { default: v('--border-default') },
}

/** Text, icons, fills, rings, etc. */
export const themeColors = { ...palettes('fg'), ...semantic }

/** Backgrounds, borders, dividers, gradients. `white` follows the card colour. */
export const surfaceColors = {
  ...palettes('bg'),
  ...semantic,
  white: v('--surface-white'),
  DEFAULT: v('--bg-gray-200'),
}
