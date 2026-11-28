<template>
  <div class="dashboard-wrapper">
    <!-- Loading -->
    <div v-if="loading && servers.length === 0" class="gate-container">
      <div class="loading-spinner-wrap">
        <div class="spinner"></div>
        <span>{{ isEn ? 'Loading servers...' : '正在加载服务器列表...' }}</span>
      </div>
    </div>

    <!-- Error -->
    <div v-else-if="loadError && servers.length === 0" class="gate-container">
      <div class="gate-card">
        <h2>{{ isEn ? 'Failed to load servers' : '加载服务器列表失败' }}</h2>
        <p class="gate-error">{{ loadError }}</p>
        <button type="button" class="retry-btn" @click="loadOnceAndConnect">
          {{ isEn ? 'Retry' : '重试' }}
        </button>
      </div>
    </div>

    <!-- Active Theme View -->
    <template v-else>
      <PremiumDashboard
        v-if="state.style === 'premium'"
        :servers="servers"
        :filtered-servers="filteredServers"
        :stats="computedStats"
        :sys-config="sysConfig"
        :site-config="state.config || {}"
        :region-list="regionList"
        :groups="groups"
        :view-mode="state.viewMode"
        :speed-unit="state.speedUnit"
        :is-en="isEn"
        v-model:search-query="searchQuery"
        v-model:status-filter="statusFilter"
        v-model:selected-region="selectedRegion"
        v-model:selected-group="selectedGroup"
        v-model:sort-by="sortBy"
        :speed-history-in="speedHistoryIn"
        :speed-history-out="speedHistoryOut"
        :peak-in="peakIn"
        :peak-out="peakOut"
        :server-trails="serverTrails"
        @open-server="openServer"
      />

      <MeowDashboard
        v-else
        :servers="servers"
        :filtered-servers="filteredServers"
        :stats="computedStats"
        :sys-config="sysConfig"
        :site-config="state.config || {}"
        :region-list="regionList"
        :groups="groups"
        :view-mode="state.viewMode"
        :speed-unit="state.speedUnit"
        :is-en="isEn"
        v-model:search-query="searchQuery"
        v-model:status-filter="statusFilter"
        v-model:selected-region="selectedRegion"
        v-model:selected-group="selectedGroup"
        v-model:sort-by="sortBy"
        :speed-history-in="speedHistoryIn"
        :speed-history-out="speedHistoryOut"
        :conn-history="connHistory"
        :peak-in="peakIn"
        :peak-out="peakOut"
        @open-server="openServer"
      />
    </template>

    <!-- WS Timeout Prompt Modal (strictly honors frontend_ws_timeout_minutes) -->
    <div v-if="wsTimedOut" class="modal-backdrop">
      <div class="modal-box">
        <h3>{{ isEn ? 'Live Connection Paused' : '实时推送已暂停' }}</h3>
        <p>
          {{
            isEn
              ? 'The real-time WebSocket session reached its configured timeout to conserve quota. Would you like to resume live updates?'
              : '实时 WebSocket 连接已达到后台设定的超时时长并自动断开以节省额度。是否继续实时监控？'
          }}
        </p>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" @click="dismissTimeout">
            {{ isEn ? 'Stay Paused' : '保持静态展示' }}
          </button>
          <button type="button" class="btn-primary" @click="resumeSockets">
            {{ isEn ? 'Continue Live' : '继续实时连接' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useSiteStore } from '../composables/useSiteStore'
import { fetchAllServers, createLiveSocket } from '../utils/api'
import {
  isServerOnline,
  mergeServerMetrics,
  getMonthlyTrafficUsed,
  getUsagePercent,
  getAveragePing,
  getExpireInfo
} from '../utils/format'
import MeowDashboard from '../components/MeowDashboard.vue'
import PremiumDashboard from '../components/PremiumDashboard.vue'

const emit = defineEmits(['ws-status'])
const router = useRouter()
const { state, isEn } = useSiteStore()

const loading = ref(true)
const loadError = ref('')
const servers = ref([])
const apiStats = ref({
  total: 0,
  online: 0,
  offline: 0,
  globalSpeedIn: 0,
  globalSpeedOut: 0,
  globalNetTx: 0,
  globalNetRx: 0
})
const sysConfig = ref({
  show_price: true,
  show_expire: true,
  show_tf: true,
  show_three_net_details: true
})

// Filters & sort
const searchQuery = ref('')
const statusFilter = ref('all')
const selectedRegion = ref('')
const selectedGroup = ref('')
const sortBy = ref('default')

// Live session rolling trails (derived purely from WS updates, zero REST polling)
const speedHistoryIn = ref([])
const speedHistoryOut = ref([])
const connHistory = ref([])
const peakIn = ref(0)
const peakOut = ref(0)
const serverTrails = ref({})

// WebSocket management & 1-second render throttle
const wsTimedOut = ref(false)
let sockets = []
let socketStates = new Map()
let pendingUpdates = new Map() // key: `${apiIndex}:${serverId}` -> latest merged delta
let flushTimer = null
let userChosePaused = false

function pushTrail(arrRef, value, limit = 24) {
  const next = [...arrRef.value, Number(value) || 0]
  arrRef.value = next.length > limit ? next.slice(next.length - limit) : next
}

function recordSessionTick() {
  const now = Date.now()
  let inSum = 0
  let outSum = 0
  let connSum = 0
  const nextTrails = { ...serverTrails.value }

  for (const s of servers.value) {
    const online = isServerOnline(s, now)
    if (online) {
      inSum += Number(s.net_in_speed) || 0
      outSum += Number(s.net_out_speed) || 0
      connSum += (Number(s.tcp_conn) || 0) + (Number(s.udp_conn) || 0)
    }
    const prev = nextTrails[s._uid] || []
    const val = online ? (Number(s.cpu) || 0) : 0
    nextTrails[s._uid] = prev.length >= 20 ? [...prev.slice(-19), val] : [...prev, val]
  }

  if (inSum > peakIn.value) peakIn.value = inSum
  if (outSum > peakOut.value) peakOut.value = outSum
  pushTrail(speedHistoryIn, inSum)
  pushTrail(speedHistoryOut, outSum)
  pushTrail(connHistory, connSum)
  serverTrails.value = nextTrails
}

function flushPendingUpdates() {
  flushTimer = null
  if (pendingUpdates.size === 0) return

  const batch = pendingUpdates
  pendingUpdates = new Map()
  const now = Date.now()

  const nextList = servers.value.map((s) => {
    const delta = batch.get(s._uid)
    if (!delta) {
      const online = isServerOnline(s, now)
      return online === s._online ? s : { ...s, _online: online }
    }
    const merged = mergeServerMetrics(s, delta)
    merged._online = isServerOnline(merged, now)
    return merged
  })

  servers.value = nextList
  recomputeLiveStats(nextList)
  recordSessionTick()
}

function scheduleFlush() {
  if (flushTimer !== null) return
  // Strictly throttle dashboard re-renders to at most once per second
  flushTimer = setTimeout(flushPendingUpdates, 1000)
}

function recomputeLiveStats(list) {
  let online = 0
  let offline = 0
  let speedIn = 0
  let speedOut = 0
  for (const s of list) {
    if (s._online) {
      online++
      speedIn += Number(s.net_in_speed) || 0
      speedOut += Number(s.net_out_speed) || 0
    } else {
      offline++
    }
  }
  apiStats.value = {
    ...apiStats.value,
    total: list.length,
    online,
    offline,
    globalSpeedIn: speedIn,
    globalSpeedOut: speedOut
  }
}

const computedStats = computed(() => apiStats.value)

const regionList = computed(() => {
  const map = new Map()
  for (const s of servers.value) {
    const code = String(s.region || '').trim().toUpperCase()
    if (!code) continue
    const cur = map.get(code) || { code, count: 0, online: 0 }
    cur.count += 1
    if (s._online) cur.online += 1
    map.set(code, cur)
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.code.localeCompare(b.code))
})

const groups = computed(() => {
  const set = new Set()
  for (const s of servers.value) {
    const g = String(s.server_group || '').trim()
    if (g) set.add(g)
  }
  return [...set]
})

const filteredServers = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  let list = servers.value.filter((s) => {
    if (statusFilter.value === 'online' && !s._online) return false
    if (statusFilter.value === 'offline' && s._online) return false
    if (statusFilter.value === 'expiring') {
      const exp = getExpireInfo(s.expire_date)
      if (!exp || (!exp.expiringSoon && !exp.expired)) return false
    }
    if (selectedRegion.value && String(s.region || '').toUpperCase() !== selectedRegion.value) return false
    if (selectedGroup.value && String(s.server_group || '') !== selectedGroup.value) return false
    if (q) {
      const hay = `${s.name || ''} ${s.server_group || ''} ${s.tags || ''} ${s.region || ''} ${s.os || ''}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  if (sortBy.value !== 'default') {
    list = [...list].sort((a, b) => {
      if (sortBy.value === 'cpu') return (Number(b.cpu) || 0) - (Number(a.cpu) || 0)
      if (sortBy.value === 'ram') return getUsagePercent(b.ram_used, b.ram_total) - getUsagePercent(a.ram_used, a.ram_total)
      if (sortBy.value === 'speed') {
        return ((Number(b.net_in_speed) || 0) + (Number(b.net_out_speed) || 0)) -
          ((Number(a.net_in_speed) || 0) + (Number(a.net_out_speed) || 0))
      }
      if (sortBy.value === 'traffic') return getMonthlyTrafficUsed(b) - getMonthlyTrafficUsed(a)
      if (sortBy.value === 'ping') {
        const pa = getAveragePing(a)
        const pb = getAveragePing(b)
        const va = typeof pa === 'number' ? pa : 999999
        const vb = typeof pb === 'number' ? pb : 999999
        return va - vb
      }
      return 0
    })
  }

  return list
})

function closeAllSockets() {
  for (const sock of sockets) sock.close()
  sockets = []
  socketStates.clear()
  if (flushTimer !== null) {
    clearTimeout(flushTimer)
    flushTimer = null
  }
  pendingUpdates.clear()
  emit('ws-status', { connected: false, state: 'closed' })
}

function updateAggregateWsStatus() {
  const vals = [...socketStates.values()]
  const anyConnected = vals.some((v) => v.connected)
  const anyTimeout = vals.some((v) => v.state === 'timeout')
  const anyConnecting = vals.some((v) => v.state === 'connecting' || v.state === 'reconnecting')
  emit('ws-status', {
    connected: anyConnected,
    state: anyConnected ? 'connected' : (anyTimeout ? 'timeout' : (anyConnecting ? 'connecting' : 'closed'))
  })
}

function connectSocketsByApiBase() {
  closeAllSockets()
  if (userChosePaused || document.hidden) return

  // Multi-apiBase: each backend WS subscribes ONLY to its own server IDs
  const idsByApi = new Map()
  for (const s of servers.value) {
    const arr = idsByApi.get(s._apiIndex) || []
    arr.push(s.id)
    idsByApi.set(s._apiIndex, arr)
  }

  const timeoutMinutes = Number(state.config?.frontend_ws_timeout_minutes) || 0

  for (const [apiIndex, ids] of idsByApi.entries()) {
    const sock = createLiveSocket({
      subscribe: 'all',
      ids,
      apiIndex,
      timeoutMinutes,
      onBatch: (samples) => {
        for (const item of samples) {
          const uid = `${item.apiIndex}:${item.serverId}`
          const prev = pendingUpdates.get(uid) || {}
          pendingUpdates.set(uid, {
            ...prev,
            ...item.data,
            last_updated: Date.now(),
            timestamp: item.ts
          })
        }
        scheduleFlush()
      },
      onStatus: (st) => {
        socketStates.set(apiIndex, st)
        updateAggregateWsStatus()
      },
      onTimeout: () => {
        wsTimedOut.value = true
      }
    })
    sockets.push(sock)
  }
}

async function loadOnceAndConnect() {
  loading.value = true
  loadError.value = ''

  const results = await fetchAllServers({
    includeTurnstile: Boolean(state.config?.turnstile_enabled)
  })

  const okResults = results.filter((r) => r.ok && r.data)
  if (okResults.length === 0) {
    loadError.value = results[0]?.error || 'Failed to fetch /api/servers'
    loading.value = false
    return
  }

  const now = Date.now()
  const merged = []
  let aggTotal = 0
  let aggOnline = 0
  let aggOffline = 0
  let aggIn = 0
  let aggOut = 0
  let aggTx = 0
  let aggRx = 0

  for (const res of okResults) {
    const data = res.data
    const list = Array.isArray(data.servers) ? data.servers : []
    if (res.apiIndex === 0 && data.sysConfig) {
      sysConfig.value = { ...sysConfig.value, ...data.sysConfig }
    }
    if (data.stats) {
      aggTotal += Number(data.stats.total) || 0
      aggOnline += Number(data.stats.online) || 0
      aggOffline += Number(data.stats.offline) || 0
      aggIn += Number(data.stats.globalSpeedIn) || 0
      aggOut += Number(data.stats.globalSpeedOut) || 0
      aggTx += Number(data.stats.globalNetTx) || 0
      aggRx += Number(data.stats.globalNetRx) || 0
    }
    for (const s of list) {
      merged.push({
        ...s,
        _apiIndex: res.apiIndex,
        _uid: `${res.apiIndex}:${s.id}`,
        _online: isServerOnline(s, now)
      })
    }
  }

  servers.value = merged
  apiStats.value = {
    total: aggTotal || merged.length,
    online: aggOnline,
    offline: aggOffline,
    globalSpeedIn: aggIn,
    globalSpeedOut: aggOut,
    globalNetTx: aggTx,
    globalNetRx: aggRx
  }
  recordSessionTick()
  loading.value = false
  connectSocketsByApiBase()
}

function openServer(server) {
  const query = server._apiIndex > 0 ? { api: String(server._apiIndex) } : {}
  router.push({ name: 'detail', params: { id: server.id }, query })
}

function dismissTimeout() {
  wsTimedOut.value = false
  userChosePaused = true
  closeAllSockets()
}

function resumeSockets() {
  wsTimedOut.value = false
  userChosePaused = false
  loadOnceAndConnect()
}

function onVisibilityChange() {
  if (document.hidden) {
    closeAllSockets()
  } else if (!userChosePaused && !wsTimedOut.value) {
    // Re-sync via single REST fetch then reconnect WS
    loadOnceAndConnect()
  }
}

onMounted(() => {
  document.addEventListener('visibilitychange', onVisibilityChange)
  loadOnceAndConnect()
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange)
  closeAllSockets()
})
</script>
