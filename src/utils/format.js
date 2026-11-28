export const ONLINE_THRESHOLD_MS = 300_000

export function normalizeTs(value) {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return 0
  return n < 1e11 ? n * 1000 : n
}

export function isServerOnline(server, now = Date.now()) {
  if (!server) return false
  const ts = normalizeTs(server.last_updated || server.timestamp)
  if (!ts) return false
  return (now - ts) < ONLINE_THRESHOLD_MS
}

export function mergeServerMetrics(target, delta) {
  if (!target || !delta || typeof delta !== 'object') return target
  const next = { ...target }
  for (const [k, v] of Object.entries(delta)) {
    if (v !== undefined) {
      next[k] = v
    }
  }
  return next
}

export function formatBytes(bytes, decimals = 2) {
  const n = Number(bytes)
  if (!Number.isFinite(n) || n < 0) return '—'
  if (n === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
  const idx = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)))
  const val = n / (1024 ** idx)
  const d = idx <= 1 ? 0 : (val >= 100 ? 1 : decimals)
  return `${val.toFixed(d)} ${units[idx]}`
}

export function formatMB(mb, decimals = 1) {
  const n = Number(mb)
  if (!Number.isFinite(n) || n < 0) return '—'
  if (n === 0) return '0 MB'
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(decimals)} TB`
  if (n >= 1024) return `${(n / 1024).toFixed(decimals)} GB`
  return `${Math.round(n)} MB`
}

export function formatSpeed(bytesPerSec, unitMode = 'bytes') {
  const n = Number(bytesPerSec)
  if (!Number.isFinite(n) || n < 0) return '—'
  if (unitMode === 'bits') {
    const bits = n * 8
    if (bits === 0) return '0 bps'
    const units = ['bps', 'Kbps', 'Mbps', 'Gbps', 'Tbps']
    const idx = Math.min(units.length - 1, Math.floor(Math.log(bits) / Math.log(1000)))
    const val = bits / (1000 ** idx)
    return `${val >= 100 ? val.toFixed(0) : val >= 10 ? val.toFixed(1) : val.toFixed(2)} ${units[idx]}`
  }
  if (n === 0) return '0 B/s'
  const units = ['B/s', 'KB/s', 'MB/s', 'GB/s', 'TB/s']
  const idx = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)))
  const val = n / (1024 ** idx)
  return `${val >= 100 ? val.toFixed(0) : val >= 10 ? val.toFixed(1) : val.toFixed(2)} ${units[idx]}`
}

export function parseTrafficLimitBytes(limitStr) {
  if (limitStr === null || limitStr === undefined) return 0
  const raw = String(limitStr).trim()
  if (!raw || raw === '0') return 0
  const m = raw.match(/^([\d.]+)\s*([KMGT]?I?B?)?$/i)
  if (!m) return 0
  const val = parseFloat(m[1])
  if (!Number.isFinite(val) || val <= 0) return 0
  const unit = (m[2] || 'GB').toUpperCase()
  if (unit.startsWith('T')) return val * (1024 ** 4)
  if (unit.startsWith('G')) return val * (1024 ** 3)
  if (unit.startsWith('M')) return val * (1024 ** 2)
  if (unit.startsWith('K')) return val * 1024
  return val
}

export function getMonthlyTrafficUsed(server) {
  if (!server) return 0
  const rx = Number(server.net_rx_monthly) || 0
  const tx = Number(server.net_tx_monthly) || 0
  const calc = String(server.traffic_calc_type || 'total').toLowerCase()
  if (calc === 'tx' || calc === 'out' || calc === 'upload') return tx
  if (calc === 'rx' || calc === 'in' || calc === 'download') return rx
  if (calc === 'max') return Math.max(rx, tx)
  return rx + tx
}

export function formatUptime(bootTime, isEn = false) {
  const ts = normalizeTs(bootTime)
  if (!ts) return '—'
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000))
  const days = Math.floor(sec / 86400)
  const hours = Math.floor((sec % 86400) / 3600)
  const mins = Math.floor((sec % 3600) / 60)
  if (days > 0) return isEn ? `${days}d ${hours}h` : `${days} 天 ${hours} 小时`
  if (hours > 0) return isEn ? `${hours}h ${mins}m` : `${hours} 小时 ${mins} 分`
  return isEn ? `${mins}m` : `${mins} 分钟`
}

export function getExpireInfo(expireDate) {
  const raw = String(expireDate || '').trim()
  if (!raw) return null
  const target = new Date(raw.includes('T') ? raw : `${raw}T23:59:59`)
  if (Number.isNaN(target.getTime())) return null
  const diffDays = Math.ceil((target.getTime() - Date.now()) / 86400000)
  return {
    date: raw.slice(0, 10),
    days: diffDays,
    expired: diffDays < 0,
    expiringSoon: diffDays >= 0 && diffDays <= 30
  }
}

export function formatPrice(server, isEn = false) {
  const raw = String(server?.price ?? '').trim()
  if (!raw) return ''
  if (raw === '0' || raw === '-1') return isEn ? 'Free' : '免费'
  const currency = server?.currency || '¥'
  const cycleMapZh = {
    month: '月', monthly: '月',
    quarter: '季', quarterly: '季',
    half_year: '半年', semiannual: '半年',
    year: '年', yearly: '年', annual: '年',
    two_year: '2年', three_year: '3年', five_year: '5年',
    permanent: '永久', lifetime: '永久'
  }
  const cycleMapEn = {
    month: 'mo', monthly: 'mo',
    quarter: 'qtr', quarterly: 'qtr',
    half_year: '6m', semiannual: '6m',
    year: 'yr', yearly: 'yr', annual: 'yr',
    two_year: '2yr', three_year: '3yr', five_year: '5yr',
    permanent: 'life', lifetime: 'life'
  }
  const cycleKey = String(server?.billing_cycle || '').toLowerCase()
  const cycle = isEn ? (cycleMapEn[cycleKey] || '') : (cycleMapZh[cycleKey] || '')
  return cycle ? `${currency}${raw} / ${cycle}` : `${currency}${raw}`
}

export function parseGpuInfo(gpuInfo) {
  if (!gpuInfo) return []
  if (Array.isArray(gpuInfo)) return gpuInfo.filter((g) => g && (g.name || g.id !== undefined))
  if (typeof gpuInfo === 'string') {
    try {
      const parsed = JSON.parse(gpuInfo)
      return Array.isArray(parsed) ? parsed.filter((g) => g && (g.name || g.id !== undefined)) : []
    } catch {
      return []
    }
  }
  return []
}

export function hasDiskIo(disk) {
  if (!disk || typeof disk !== 'object') return false
  return (
    (Number(disk.read_bps) || 0) > 0 ||
    (Number(disk.write_bps) || 0) > 0 ||
    (Number(disk.read_iops) || 0) > 0 ||
    (Number(disk.write_iops) || 0) > 0 ||
    (Number(disk.await_ms) || 0) > 0 ||
    (Number(disk.util) || 0) > 0
  )
}

/**
 * Tri-state probe value check:
 * - false or undefined => not configured (hidden)
 * - null => timeout
 * - number (including 0) => valid numeric value
 */
export function isProbeConfigured(val) {
  return val !== false && val !== undefined
}

export function formatPingVal(val, isEn = false) {
  if (val === null) return isEn ? 'Timeout' : '超时'
  const n = Number(val)
  if (!Number.isFinite(n)) return '—'
  return `${Math.round(n)} ms`
}

export function formatLossVal(val) {
  if (val === null) return '100%'
  const n = Number(val)
  if (!Number.isFinite(n)) return '—'
  return n === 0 ? '0%' : `${n.toFixed(1)}%`
}

export function getPingSeverity(ms) {
  if (ms === null) return 'bad'
  const n = Number(ms)
  if (!Number.isFinite(n)) return 'idle'
  if (n < 80) return 'good'
  if (n < 160) return 'warn'
  return 'bad'
}

export function getUsagePercent(used, total) {
  const u = Number(used)
  const t = Number(total)
  if (!Number.isFinite(u) || !Number.isFinite(t) || t <= 0) return 0
  return Math.max(0, Math.min(100, (u / t) * 100))
}

export function getProbeChannels(server, siteConfig) {
  const defs = [
    { key: 'ct', pingField: 'ping_ct', lossField: 'loss_ct', label: siteConfig?.custom_ct_name || '电信', color: '#16a34a' },
    { key: 'cu', pingField: 'ping_cu', lossField: 'loss_cu', label: siteConfig?.custom_cu_name || '联通', color: '#f59e0b' },
    { key: 'cm', pingField: 'ping_cm', lossField: 'loss_cm', label: siteConfig?.custom_cm_name || '移动', color: '#3b82f6' },
    { key: 'bd', pingField: 'ping_bd', lossField: 'loss_bd', label: siteConfig?.custom_bd_name || 'BGP', color: '#b02e63' },
    { key: 'node_1', pingField: 'ping_node_1', lossField: 'loss_node_1', label: siteConfig?.node_1_name || 'Node 1', color: '#8b5cf6' },
    { key: 'node_2', pingField: 'ping_node_2', lossField: 'loss_node_2', label: siteConfig?.node_2_name || 'Node 2', color: '#06b6d4' },
    { key: 'node_3', pingField: 'ping_node_3', lossField: 'loss_node_3', label: siteConfig?.node_3_name || 'Node 3', color: '#ec4899' },
    { key: 'node_4', pingField: 'ping_node_4', lossField: 'loss_node_4', label: siteConfig?.node_4_name || 'Node 4', color: '#84cc16' }
  ]
  return defs
    .filter((d) => isProbeConfigured(server?.[d.pingField]))
    .map((d) => ({
      ...d,
      ping: server[d.pingField],
      loss: isProbeConfigured(server?.[d.lossField]) ? server[d.lossField] : undefined
    }))
}

export function getAveragePing(server) {
  if (!server) return null
  const fields = ['ping_ct', 'ping_cu', 'ping_cm', 'ping_bd', 'ping_node_1', 'ping_node_2', 'ping_node_3', 'ping_node_4']
  const vals = []
  let hasTimeout = false
  for (const f of fields) {
    const v = server[f]
    if (v === false || v === undefined) continue
    if (v === null) { hasTimeout = true; continue }
    const n = Number(v)
    if (Number.isFinite(n)) vals.push(n)
  }
  if (vals.length > 0) return vals.reduce((a, b) => a + b, 0) / vals.length
  return hasTimeout ? null : false
}

export function getAverageLoss(server) {
  if (!server) return false
  const fields = ['loss_ct', 'loss_cu', 'loss_cm', 'loss_bd', 'loss_node_1', 'loss_node_2', 'loss_node_3', 'loss_node_4']
  const vals = []
  for (const f of fields) {
    const v = server[f]
    if (v === false || v === undefined || v === null) continue
    const n = Number(v)
    if (Number.isFinite(n)) vals.push(n)
  }
  if (vals.length === 0) return false
  return vals.reduce((a, b) => a + b, 0) / vals.length
}
