import { getApiBase } from './config.js'

export const STORAGE_KEYS = {
  JWT_TOKEN: 'jwt_token',
  TURNSTILE_TOKEN: 'turnstile_token',
  TURNSTILE_VERIFIED: 'turnstile_verified',
  STYLE_PREF: 'cfsm_mp_style',
  VIEW_PREF: 'cfsm_mp_view',
  SPEED_UNIT: 'cfsm_mp_speed_unit',
  LANG_PREF: 'language_preference'
}

let onAuthExpired = null
let onTurnstileRejected = null

export function registerHttpHandlers({ onUnauthorized, onForbidden } = {}) {
  onAuthExpired = onUnauthorized || null
  onTurnstileRejected = onForbidden || null
}

export function getJwtToken() {
  try {
    return localStorage.getItem(STORAGE_KEYS.JWT_TOKEN) || ''
  } catch {
    return ''
  }
}

export function clearJwtToken() {
  try {
    localStorage.removeItem(STORAGE_KEYS.JWT_TOKEN)
  } catch {}
}

export function getTurnstileToken() {
  try {
    return localStorage.getItem(STORAGE_KEYS.TURNSTILE_TOKEN) || ''
  } catch {
    return ''
  }
}

export function setTurnstileToken(token) {
  try {
    if (token) localStorage.setItem(STORAGE_KEYS.TURNSTILE_TOKEN, token)
    else localStorage.removeItem(STORAGE_KEYS.TURNSTILE_TOKEN)
  } catch {}
}

export function getTurnstileVerified() {
  try {
    return localStorage.getItem(STORAGE_KEYS.TURNSTILE_VERIFIED) || ''
  } catch {
    return ''
  }
}

export function setTurnstileVerified(val) {
  try {
    if (val) localStorage.setItem(STORAGE_KEYS.TURNSTILE_VERIFIED, val)
    else localStorage.removeItem(STORAGE_KEYS.TURNSTILE_VERIFIED)
  } catch {}
}

export function clearTurnstileCache() {
  setTurnstileToken('')
  setTurnstileVerified('')
}

export function redirectToAdmin() {
  if (typeof window !== 'undefined') {
    window.location.assign('/admin#/admin')
  }
}

export async function requestJson(path, options = {}) {
  const {
    method = 'GET',
    body = null,
    baseUrl = getApiBase(0),
    includeAuth = true,
    includeTurnstile = false,
    handleAuthError = true,
    timeoutMs = 15000
  } = options

  const headers = {}
  if (body != null) {
    headers['Content-Type'] = 'application/json'
  }
  if (includeAuth) {
    const jwt = getJwtToken()
    if (jwt) headers['Authorization'] = `Bearer ${jwt}`
  }
  if (includeTurnstile) {
    const verified = getTurnstileVerified()
    const token = getTurnstileToken()
    if (verified) {
      headers['X-Turnstile-Verified'] = verified
    } else if (token) {
      headers['X-Turnstile-Token'] = token
    }
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timer = controller && timeoutMs > 0
    ? setTimeout(() => controller.abort(), timeoutMs)
    : null

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body != null ? JSON.stringify(body) : undefined,
      credentials: 'include',
      signal: controller ? controller.signal : undefined
    })

    if (res.status === 401) {
      clearJwtToken()
      if (handleAuthError && typeof onAuthExpired === 'function') {
        onAuthExpired()
      }
      return { ok: false, status: 401, error: 'Unauthorized', baseUrl }
    }

    if (res.status === 403) {
      clearTurnstileCache()
      if (handleAuthError && typeof onTurnstileRejected === 'function') {
        onTurnstileRejected()
      }
      return { ok: false, status: 403, error: 'Turnstile verification required', baseUrl }
    }

    let data = null
    try {
      data = await res.json()
    } catch {
      data = null
    }

    if (!res.ok) {
      const msg = data?.error || data?.message || `HTTP ${res.status}`
      return { ok: false, status: res.status, error: msg, data, baseUrl }
    }

    if (data && typeof data === 'object' && data.turnstile_verified) {
      setTurnstileVerified(data.turnstile_verified)
      setTurnstileToken('')
    }

    return { ok: true, status: res.status, data, baseUrl }
  } catch (err) {
    const isAbort = err && err.name === 'AbortError'
    return {
      ok: false,
      status: 0,
      error: isAbort ? 'Request timed out' : (err?.message || 'Network error'),
      baseUrl
    }
  } finally {
    if (timer) clearTimeout(timer)
  }
}
