import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import useAuthStore from '../../store/useAuthStore'
import { effectivePermissions, homePathFor } from '../../lib/access'
import { mockSignIn } from '../../api/users'

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true'

function redirectToAuthentik() {
  if (!window.location.hostname.endsWith('.decoinkssuite.com')) return
  const rd = `${window.location.origin}${window.location.pathname}${window.location.search}`
  window.location.replace(`${window.location.origin}/outpost.goauthentik.io/start?rd=${encodeURIComponent(rd)}`)
}

const MOCK_USERS = {
  'admin@decoinks.com': { password: 'password', role: 'admin', name: 'Admin User' },
  'analyst@decoinks.com': { password: 'password', role: 'analyst', name: 'Analyst User' },
}

function mockLogin(loginId, password) {
  const token = btoa(`${loginId}:${Date.now()}`)
  const user = MOCK_USERS[loginId.trim().toLowerCase()]
  if (user && user.password === password) {
    const u = { email: loginId.trim().toLowerCase(), name: user.name, role: user.role }
    return { token, user: { ...u, permissions: effectivePermissions(u) } }
  }
  // Users added on the Users & Access page (until the page is reloaded).
  const created = mockSignIn(loginId, password)
  if (created === 'disabled') return { error: 'Account disabled' }
  if (created) {
    const { id, email, name, username, role, permissions } = created
    return { token, user: { id, email, name, username, role, permissions } }
  }
  return { error: 'Invalid email/username or password' }
}

export default function LoginPage() {
  const navigate = useNavigate()
  const setToken = useAuthStore((s) => s.setToken)
  const setUser = useAuthStore((s) => s.setUser)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)

  useEffect(() => {
    let active = true
    async function authenticateWithSso() {
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL}/auth/sso`, { method: 'POST' })
        if (!res.ok) { redirectToAuthentik(); return }
        const data = await res.json()
        if (!active) return
        localStorage.setItem('auth_token', data.token)
        setToken(data.token)
        setUser(data.user)
        navigate(homePathFor(data.user), { replace: true })
      } catch {
        redirectToAuthentik()
      }
    }
    authenticateWithSso()
    return () => { active = false }
  }, [navigate, setToken, setUser])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!email.trim()) { setError('Email or username is required'); return }
    if (!password) { setError('Password is required'); return }

    setLoading(true)
    try {
      if (USE_MOCKS) {
        await new Promise((r) => setTimeout(r, 600))
        const result = mockLogin(email, password)
        if (result.error) { setError(result.error); setLoading(false); return }
        localStorage.setItem('auth_token', result.token)
        setToken(result.token)
        setUser(result.user)
        navigate(homePathFor(result.user), { replace: true })
      } else {
        const res = await fetch(`${import.meta.env.VITE_API_URL}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        })
        const data = await res.json()
        if (!res.ok) { setError((typeof data.detail === 'string' && data.detail) || data.message || 'Login failed'); setLoading(false); return }
        localStorage.setItem('auth_token', data.token)
        setToken(data.token)
        setUser(data.user)
        navigate(homePathFor(data.user), { replace: true })
      }
    } catch {
      setError('Network error — please try again')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-app px-4">
      <div className="w-full max-w-md">
        {/* Logo / Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary-600 mb-4">
            <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-text-primary">AI Ads Supervisor</h1>
          <p className="text-sm text-text-secondary mt-1">Sign in to your workspace</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
          {USE_MOCKS && (
            <div className="mb-5 rounded-lg bg-blue-50 border border-blue-100 px-4 py-3 text-xs text-blue-700">
              <span className="font-semibold">Demo mode</span> — use{' '}
              <button
                type="button"
                className="underline hover:no-underline"
                onClick={() => { setEmail('admin@decoinks.com'); setPassword('password') }}
              >
                admin@decoinks.com / password
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {/* Email or username */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-text-primary mb-1.5">
                Email or username
              </label>
              <input
                id="email"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-text-primary placeholder-gray-400 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
                aria-required="true"
              />
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-sm font-medium text-text-primary">
                  Password
                </label>
                <button
                  type="button"
                  className="text-xs text-primary-600 hover:underline"
                  tabIndex={-1}
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 pr-10 text-sm text-text-primary placeholder-gray-400 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
                  aria-required="true"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                >
                  {showPass ? (
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 4.411m0 0L21 21" />
                    </svg>
                  ) : (
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700"
              >
                <svg className="h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.068 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Signing in…
                </span>
              ) : (
                'Sign in'
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-gray-400 mt-6">
          &copy; {new Date().getFullYear()} Decoinks. All rights reserved.
        </p>
      </div>
    </div>
  )
}
