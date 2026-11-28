import { getApiBases, getApiBase, getWsUrl } from './config.js'
import { requestJson, getJwtToken } from './http.js'

export const ALLOWED_HISTORY_HOURS = [0.167, 0.5, 1, 6, 12, 24, 48, 96, 168]

export async function fetchConfigs({ includeTurnstile = false } = {}) {
  const bases = getApiBases()
  const results = await Promise.all(
    bases.map((baseUrl, apiIndex) =>
      requestJson('/api/config', {
        baseUrl,
        includeAuth: true,
        includeTurnstile,
        handleAuthError: false
      }).then((res) => ({ ...res, apiIndex }))
    )
  )
  return results
}

export async function fetchAllServers({ includeTurnstile = false } = {}) {
  const bases = getApiBases()
  const results = await Promise.all(
    bases.map((baseUrl, apiIndex) =>
      requestJson('/api/servers', {
        baseUrl,
        includeAuth: true,
        includeTurnstile,
        handleAuthError: true
      }).then((res) => ({ ...res, apiIndex }))
    )
  )
  return results
}

export async function fetchServerDetail(id, { apiIndex = 0, includeTurnstile = false } = {}) {
  const baseUrl = getApiBase(apiIndex)
  return requestJson(`/api/server?id=${encodeURIComponent(id)}`, {
    baseUrl,
    includeAuth: true,
    includeTurnstile,
    handleAuthError: true
  })
}

export async function fetchServerHistory(id, hours = 0.167, { apiIndex = 0, includeTurnstile = false } = {}) {
  const validHours = ALLOWED_HISTORY_HOURS.includes(Number(hours)) ? Number(hours) : 0.167
  const baseUrl = getApiBase(apiIndex)
  return requestJson(`/api/history/all?id=${encodeURIComponent(id)}&hours=${validHours}`, {
    baseUrl,
    includeAuth: true,
    includeTurnstile,
    handleAuthError: false,
    timeoutMs: 30000
  })
}

export async function saveThemeOptionsApi(themeOptions, { apiIndex = 0, includeTurnstile = false } = {}) {
  if (!themeOptions || typeof themeOptions !== 'object' || Array.isArray(themeOptions)) {
    throw new Error('invalidThemeOptionsFormat')
  }
  const baseUrl = getApiBase(apiIndex)
  return requestJson('/api/theme_options', {
    method: 'POST',
    body: { theme_options: themeOptions },
    baseUrl,
    includeAuth: true,
    includeTurnstile,
    handleAuthError: true
  })
}

export function createLiveSocket({
  subscribe = 'all',
  ids = [],
  apiIndex = 0,
  timeoutMinutes = 0,
  onBatch,
  onStatus,
  onTimeout
} = {}) {
  const baseUrl = getApiBase(apiIndex)
  const scope = String(subscribe || 'all')
  const isAll = scope.toLowerCase() === 'all'
  const validIds = Array.isArray(ids) ? ids.filter(Boolean).slice(0, 500) : []
  const maxDurationMs = Number.isInteger(Number(timeoutMinutes)) && Number(timeoutMinutes) > 0
    ? Number(timeoutMinutes) * 60 * 1000
    : 0

  let ws = null
  let closedManually = false
  let timedOut = false
  let reconnectTimer = null
  let lifetimeTimer = null
  let heartbeatTimer = null
  let attempts = 0
  let delayMs = 1000
  const MAX_ATTEMPTS = 10
  const MAX_DELAY_MS = 30000

  function clearTimers() {
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null }
    if (lifetimeTimer) { clearTimeout(lifetimeTimer); lifetimeTimer = null }
    if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null }
  }

  function emitStatus(connected, state) {
    if (typeof onStatus === 'function') {
      onStatus({ connected, state, apiIndex })
    }
  }

  function startLifetimeTimer() {
    if (!maxDurationMs) return
    if (lifetimeTimer) clearTimeout(lifetimeTimer)
    lifetimeTimer = setTimeout(() => {
      timedOut = true
      closedManually = true
      clearTimers()
      if (ws) {
        try { ws.close(1000, 'timeout') } catch {}
        ws = null
      }
      emitStatus(false, 'timeout')
      if (typeof onTimeout === 'function') onTimeout()
    }, maxDurationMs)
  }

  function connect() {
    if (closedManually || timedOut) return
    if (isAll && validIds.length === 0) return

    const url = getWsUrl(baseUrl, isAll ? 'all' : scope, getJwtToken())
    emitStatus(false, 'connecting')

    try {
      ws = new WebSocket(url)
    } catch {
      scheduleReconnect()
      return
    }

    ws.onopen = () => {
      attempts = 0
      delayMs = 1000
      if (isAll) {
        try {
          ws.send(JSON.stringify({ type: 'subscribe', scope: 'all', ids: validIds }))
        } catch {}
      }
      emitStatus(true, 'connected')
      startLifetimeTimer()
      heartbeatTimer = setInterval(() => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          try { ws.send(JSON.stringify({ type: 'ping', ts: Date.now() })) } catch {}
        }
      }, 30000)
    }

    ws.onmessage = (event) => {
      let msg = null
      try {
        msg = JSON.parse(event.data)
      } catch {
        return
      }
      if (!msg || msg.type !== 'batchUpdate' || !Array.isArray(msg.updates)) return
      const normalized = []
      for (const update of msg.updates) {
        if (!update || !update.serverId) continue
        const samples = Array.isArray(update.samples) ? update.samples : []
        for (const sample of samples) {
          if (!sample || typeof sample !== 'object') continue
          const payload = sample.data || sample.payload || sample.metrics
          if (!payload || typeof payload !== 'object') continue
          const rawTs = Number(sample.ts || sample.timestamp || payload.last_updated || msg.ts || Date.now())
          const ts = rawTs > 0 && rawTs < 1e11 ? rawTs * 1000 : (rawTs || Date.now())
          normalized.push({
            serverId: update.serverId,
            apiIndex,
            ts,
            data: payload
          })
        }
      }
      if (normalized.length > 0 && typeof onBatch === 'function') {
        onBatch(normalized)
      }
    }

    ws.onerror = () => {
      // handled in onclose
    }

    ws.onclose = (ev) => {
      if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null }
      ws = null
      if (closedManually || timedOut) {
        emitStatus(false, timedOut ? 'timeout' : 'closed')
        return
      }
      if (ev && ev.code === 1008) {
        emitStatus(false, 'rejected')
        return
      }
      emitStatus(false, 'reconnecting')
      scheduleReconnect()
    }
  }

  function scheduleReconnect() {
    if (closedManually || timedOut) return
    if (attempts >= MAX_ATTEMPTS) {
      emitStatus(false, 'disconnected')
      return
    }
    attempts += 1
    const wait = Math.min(delayMs, MAX_DELAY_MS)
    delayMs = Math.min(delayMs * 2, MAX_DELAY_MS)
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      connect()
    }, wait)
  }

  function close() {
    closedManually = true
    clearTimers()
    if (ws) {
      try { ws.close(1000, 'client_close') } catch {}
      ws = null
    }
    emitStatus(false, 'closed')
  }

  function resumeAfterTimeout() {
    timedOut = false
    closedManually = false
    attempts = 0
    delayMs = 1000
    connect()
  }

  connect()
  return { close, resumeAfterTimeout }
}
