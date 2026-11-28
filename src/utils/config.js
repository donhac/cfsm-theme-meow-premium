const stripTrailingSlash = (s) => String(s || '').replace(/\/+$/, '')

let cachedBases = null

export function getApiBases() {
  if (cachedBases) return cachedBases
  const meta = typeof document !== 'undefined'
    ? document.querySelector('meta[name="apiBase"]')?.getAttribute('content') || ''
    : ''
  const parsed = meta
    .split(',')
    .map((s) => stripTrailingSlash(s.trim()))
    .filter(Boolean)
  cachedBases = parsed.length > 0
    ? parsed
    : [stripTrailingSlash(typeof window !== 'undefined' ? window.location.origin : '')]
  return cachedBases
}

export function getApiBase(index = 0) {
  const bases = getApiBases()
  return bases[index] || bases[0] || ''
}

export function getWsUrl(baseUrl, subscribe, token = '') {
  const origin = baseUrl || (typeof window !== 'undefined' ? window.location.origin : '')
  const parsed = new URL(origin)
  parsed.protocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:'
  parsed.pathname = '/api/ws'
  parsed.search = ''
  parsed.searchParams.set('subscribe', subscribe || 'all')
  const sameHost = typeof window !== 'undefined' && parsed.host === window.location.host
  if (!sameHost && token) {
    parsed.searchParams.set('token', token)
  }
  return parsed.toString()
}

export function getFlagUrl(regionCode) {
  const code = String(regionCode || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '')
  if (!code) return ''
  return `/flags/${code}.svg`
}
