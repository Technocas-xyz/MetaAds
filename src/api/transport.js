import client from './client'

export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true'

const delay = (ms = 300) => new Promise((r) => window.setTimeout(r, ms))
export const mock = (data) => delay().then(() => data)

// Mock-mode data that survives a page reload (local preview only).
export function loadMock(key, fallback) {
  try {
    const raw = window.localStorage.getItem(`mock:${key}`)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export function saveMock(key, value) {
  try {
    window.localStorage.setItem(`mock:${key}`, JSON.stringify(value))
  } catch {
    // storage unavailable (tests, private mode): keep it in memory only
  }
}

export default client
