import animate from 'tailwindcss-animate'
import { themeColors, surfaceColors, themeVariables } from './theme.js'

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    // ── Container ──────────────────────────────────────────────────────────
    container: {
      center: true,
      padding: {
        DEFAULT: '1rem',
        lg: '2rem',
      },
    },
    extend: {
      // ── Colors ─────────────────────────────────────────────────────────
      // Every colour is a CSS variable (see theme.js) so the whole app
      // switches between light and dark with the "dark" class on <html>.
      colors: themeColors,
      backgroundColor: surfaceColors,
      borderColor: surfaceColors,
      divideColor: surfaceColors,
      gradientColorStops: surfaceColors,
      ringOffsetColor: { DEFAULT: 'rgb(var(--surface-white) / <alpha-value>)' },

      // ── Typography ──────────────────────────────────────────────────────
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },

      // Section 2.2 — type scale
      // [size, { lineHeight, fontWeight, letterSpacing? }]
      fontSize: {
        'display-2xl': ['4.5rem',   { lineHeight: '1.1',  fontWeight: '700', letterSpacing: '-0.02em' }],
        'display-xl':  ['3.75rem',  { lineHeight: '1.1',  fontWeight: '700', letterSpacing: '-0.02em' }],
        h1:            ['2.25rem',  { lineHeight: '1.2',  fontWeight: '700', letterSpacing: '-0.01em' }],
        h2:            ['1.875rem', { lineHeight: '1.25', fontWeight: '600', letterSpacing: '-0.01em' }],
        h3:            ['1.5rem',   { lineHeight: '1.3',  fontWeight: '600' }],
        h4:            ['1.25rem',  { lineHeight: '1.35', fontWeight: '600' }],
        body:          ['1rem',     { lineHeight: '1.5',  fontWeight: '400' }],
        'body-sm':     ['0.9375rem',{ lineHeight: '1.5',  fontWeight: '400' }],
        caption:       ['0.875rem', { lineHeight: '1.4',  fontWeight: '400' }],
        micro:         ['0.75rem',  { lineHeight: '1.4',  fontWeight: '400' }],
      },

      // ── Shadows ─────────────────────────────────────────────────────────
      boxShadow: {
        card:       '0 1px 2px 0 rgb(16 24 40 / 0.04), 0 2px 8px -2px rgb(16 24 40 / 0.06)',
        'card-hover': '0 8px 20px -6px rgb(31 90 232 / 0.18), 0 2px 6px -1px rgb(16 24 40 / 0.06)',
      },

      // ── Border radius ───────────────────────────────────────────────────
      borderRadius: {
        card: '14px',
        btn:  '9px',
      },

      // ── Motion ──────────────────────────────────────────────────────────
      keyframes: {
        'page-in':  { from: { opacity: '0', transform: 'translateY(6px)' },  to: { opacity: '1', transform: 'none' } },
        'rise-in':  { from: { opacity: '0', transform: 'translateY(10px)' }, to: { opacity: '1', transform: 'none' } },
        shimmer:    { from: { backgroundPosition: '200% 0' }, to: { backgroundPosition: '-200% 0' } },
        'bar-grow': { from: { transform: 'scaleX(0)' }, to: { transform: 'scaleX(1)' } },
      },
      animation: {
        'page-in':  'page-in 220ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'rise-in':  'rise-in 320ms cubic-bezier(0.16, 1, 0.3, 1) both',
        shimmer:    'shimmer 1.6s linear infinite',
        'bar-grow': 'bar-grow 600ms cubic-bezier(0.16, 1, 0.3, 1) both',
      },
    },
  },
  plugins: [
    animate,
    // Light values on :root, dark values on .dark
    function ({ addBase }) {
      addBase(themeVariables)
    },
    // Container utility (center + padding already set in theme.container above)
    function ({ addUtilities }) {
      addUtilities({
        '.scrollbar-hide': {
          '-ms-overflow-style': 'none',
          'scrollbar-width': 'none',
          '&::-webkit-scrollbar': { display: 'none' },
        },
      })
    },
  ],
}
