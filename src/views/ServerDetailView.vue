<template>
  <div class="detail-page">
    <div class="detail-nav">
      <router-link to="/" class="back-btn">
        ← {{ isEn ? 'Back to Overview' : '返回监控总览' }}
      </router-link>
      <div v-if="server" class="detail-range-bar" role="group" :aria-label="isEn ? 'History range' : '历史范围'">
        <button
          v-for="opt in rangeOptions"
          :key="opt.hours"
          type="button"
          class="range-btn"
          :class="{ active: selectedHours === opt.hours, locked: opt.hours > 24 && !isLoggedIn }"
          :disabled="historyLoading"
          @click="selectHours(opt.hours)"
        >
          {{ isEn ? opt.en : opt.zh }}
        </button>
      </div>
    </div>

    <div v-if="loading && !server" class="gate-container">
      <div class="loading-spinner-wrap">
        <div class="spinner"></div>
        <span>{{ isEn ? 'Loading server details...' : '正在加载服务器详情...' }}</span>
      </div>
    </div>

    <div v-else-if="error && !server" class="gate-container">
      <div class="gate-card">
        <h2>{{ isEn ? 'Server unavailable' : '无法加载服务器详情' }}</h2>
        <p class="gate-error">{{ error }}</p>
        <button type="button" class="retry-btn" @click="loadDetailAndHistory">{{ isEn ? 'Retry' : '重试' }}</button>
      </div>
    </div>

    <template v-else-if="server">
      <!-- Hero Spec Card -->
      <section class="detail-hero-card">
        <div class="detail-hero-top">
          <div class="detail-title-group">
            <span class="status-dot lg" :class="serverOnline ? 'ok' : 'off'"></span>
            <img v-if="server.region" :src="getFlagUrl(server.region)" :alt="server.region" class="flag-lg" @error="hideImg" />
            <div>
              <h2 class="detail-name">{{ server.name }}</h2>
              <div class="detail-meta-line">
                <span>{{ getRegionLabel(server.region, isEn) }}</span>
                <span v-if="server.server_group">· {{ server.server_group }}</span>
                <span v-if="server.os">· {{ server.os }}</span>
                <span v-if="server.arch">({{ server.arch }})</span>
                <span v-if="server.agent_version">· Agent {{ server.agent_version }}</span>
              </div>
            </div>
          </div>

          <div class="detail-badges">
            <img :src="getOsIconUrl(server.os)" :alt="getOsShortName(server.os)" class="os-icon lg" @error="hideImg" />
            <span v-if="server.ip_v4 === '1'" class="ip-badge">IPv4</span>
            <span v-if="server.ip_v6 === '1'" class="ip-badge">IPv6</span>
            <span v-if="formatPrice(server, isEn)" class="price-pill">{{ formatPrice(server, isEn) }}</span>
          </div>
        </div>

        <!-- Live KPI Strip -->
        <div class="detail-kpi-strip tabular">
          <div class="detail-kpi">
            <span class="dk-label">CPU</span>
            <strong class="dk-val">{{ formatPct(server.cpu) }}</strong>
            <span class="dk-sub">{{ server.cpu_cores ? `${server.cpu_cores} ${isEn ? 'Cores' : '核'}` : '' }} {{ server.cpu_info || '' }}</span>
          </div>
          <div class="detail-kpi">
            <span class="dk-label">{{ isEn ? 'Memory' : '内存' }}</span>
            <strong class="dk-val">{{ formatPct(getUsagePercent(server.ram_used, server.ram_total)) }}</strong>
            <span class="dk-sub">{{ formatMB(server.ram_used) }} / {{ formatMB(server.ram_total) }}</span>
          </div>
          <div class="detail-kpi">
            <span class="dk-label">{{ isEn ? 'Disk' : '硬盘' }}</span>
            <strong class="dk-val">{{ formatPct(getUsagePercent(server.disk_used, server.disk_total)) }}</strong>
            <span class="dk-sub">{{ formatMB(server.disk_used) }} / {{ formatMB(server.disk_total) }}</span>
          </div>
          <div class="detail-kpi">
            <span class="dk-label">{{ isEn ? 'Live Speed' : '实时网速' }}</span>
            <strong class="dk-val">↓ {{ formatSpeed(server.net_in_speed, state.speedUnit) }}</strong>
            <span class="dk-sub">↑ {{ formatSpeed(server.net_out_speed, state.speedUnit) }}</span>
          </div>
          <div class="detail-kpi">
            <span class="dk-label">{{ isEn ? 'Monthly Traffic' : '本月流量' }}</span>
            <strong class="dk-val">{{ formatBytes(getMonthlyTrafficUsed(server)) }}</strong>
            <span class="dk-sub">↓ {{ formatBytes(server.net_rx_monthly, 1) }} · ↑ {{ formatBytes(server.net_tx_monthly, 1) }}</span>
          </div>
          <div class="detail-kpi">
            <span class="dk-label">{{ isEn ? 'Uptime & Load' : '运行时间 · 负载' }}</span>
            <strong class="dk-val">{{ formatUptime(server.boot_time, isEn) }}</strong>
            <span class="dk-sub">Load {{ server.load_avg || '—' }} · TCP {{ server.tcp_conn ?? '—' }} / UDP {{ server.udp_conn ?? '—' }}</span>
          </div>
        </div>

        <!-- Secondary Hardware Specs -->
        <div class="detail-spec-tags">
          <span v-if="server.kernel_version" class="spec-chip">Kernel: {{ server.kernel_version }}</span>
          <span v-if="Number(server.swap_total) > 0" class="spec-chip">
            Swap: {{ formatMB(server.swap_used) }} / {{ formatMB(server.swap_total) }}
          </span>
          <span v-if="server.processes" class="spec-chip">{{ isEn ? 'Processes' : '进程' }}: {{ server.processes }}</span>
          <span v-if="server.reset_day" class="spec-chip">{{ isEn ? `Traffic Reset: Day ${server.reset_day}` : `流量重置日：每月 ${server.reset_day} 日` }}</span>
          <span v-if="getExpireInfo(server.expire_date)" class="spec-chip">
            {{ isEn ? 'Expires' : '到期' }}: {{ getExpireInfo(server.expire_date).date }}
          </span>
          <span v-for="g in gpuList" :key="g.id" class="spec-chip">
            GPU: {{ g.name }} ({{ g.info !== null && g.info !== undefined ? `${g.info}%` : '—' }})
          </span>
        </div>

        <!-- Current Latency Channels Summary -->
        <div v-if="liveChannels.length > 0" class="detail-probe-grid">
          <div v-for="ch in liveChannels" :key="ch.key" class="detail-probe-pill">
            <span class="dp-label">
              <i class="legend-dot" :style="{ background: ch.color }"></i>
              {{ ch.label }}
            </span>
            <strong class="dp-val tabular">{{ formatPingVal(ch.ping, isEn) }}</strong>
            <span v-if="ch.loss !== undefined" class="dp-loss tabular">
              {{ isEn ? 'Loss' : '丢包' }} {{ formatLossVal(ch.loss) }}
            </span>
          </div>
        </div>
      </section>

      <!-- History Notice (e.g., 401 when guest selects >24h) -->
      <div v-if="historyNotice" class="history-notice">
        {{ historyNotice }}
      </div>

      <!-- Charts Grid -->
      <section class="detail-charts-grid">
        <HistoryChart
          :title="isEn ? 'CPU & Memory Usage (%)' : 'CPU 与内存使用率 (%)'"
          :timestamps="historyTimestamps"
          :series="cpuRamSeries"
          :unit-formatter="(v) => `${v.toFixed(1)}%`"
          :max-fixed="100"
          :is-en="isEn"
        />

        <HistoryChart
          :title="isEn ? 'Network Speed' : '网络上下行速率'"
          :timestamps="historyTimestamps"
          :series="netSpeedSeries"
          :unit-formatter="(v) => formatSpeed(v, state.speedUnit)"
          :is-en="isEn"
        />

        <HistoryChart
          v-if="latencySeries.length > 0"
          :title="isEn ? 'Network Latency (ms)' : '线路延迟监控 (ms)'"
          :timestamps="historyTimestamps"
          :series="latencySeries"
          :unit-formatter="(v) => `${Math.round(v)} ms`"
          :is-en="isEn"
        />

        <HistoryChart
          v-if="lossSeries.length > 0"
          :title="isEn ? 'Packet Loss (%)' : '线路丢包率 (%)'"
          :timestamps="historyTimestamps"
          :series="lossSeries"
          :unit-formatter="(v) => `${v.toFixed(1)}%`"
          :is-en="isEn"
        />

        <HistoryChart
          :title="isEn ? 'TCP / UDP Connections' : 'TCP / UDP 连接数'"
          :timestamps="historyTimestamps"
          :series="connSeries"
          :unit-formatter="(v) => String(Math.round(v))"
          :is-en="isEn"
        />

        <HistoryChart
          v-if="hasDiskIoHistory"
          :title="isEn ? 'Disk I/O Throughput' : '磁盘 IO 吞吐'"
          :timestamps="historyTimestamps"
          :series="diskIoSeries"
          :unit-formatter="(v) => formatSpeed(v, 'bytes')"
          :is-en="isEn"
        />

        <HistoryChart
          v-if="gpuSeries.length > 0"
          :title="isEn ? 'GPU Utilization (%)' : 'GPU 使用率 (%)'"
          :timestamps="historyTimestamps"
          :series="gpuSeries"
          :unit-formatter="(v) => `${v.toFixed(1)}%`"
          :max-fixed="100"
          :is-en="isEn"
        />
      </section>
    </template>

    <!-- WS Timeout Modal -->
    <div v-if="wsTimedOut" class="modal-backdrop">
      <div class="modal-box">
        <h3>{{ isEn ? 'Live Connection Paused' : '实时推送已暂停' }}</h3>
        <p>{{ isEn ? 'Real-time updates paused due to timeout. Resume?' : '实时连接已达到超时时间并断开。是否继续实时刷新？' }}</p>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" @click="dismissTimeout">{{ isEn ? 'Stay Paused' : '保持静态' }}</button>
          <button type="button" class="btn-primary" @click="resumeSocket">{{ isEn ? 'Continue' : '继续连接' }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useSiteStore } from '../composables/useSiteStore'
import { fetchServerDetail, fetchServerHistory, createLiveSocket } from '../utils/api'
import { getFlagUrl } from '../utils/config'
import { getOsIconUrl, getOsShortName } from '../utils/osIcon'
import { getRegionLabel } from '../utils/geo'
import {
  isServerOnline,
  mergeServerMetrics,
  normalizeTs,
  formatBytes,
  formatMB,
  formatSpeed,
  formatUptime,
  formatPrice,
  formatPingVal,
  formatLossVal,
  getExpireInfo,
  getMonthlyTrafficUsed,
  getUsagePercent,
  getProbeChannels,
  parseGpuInfo,
  hasDiskIo,
  isProbeConfigured
} from '../utils/format'
import HistoryChart from '../components/HistoryChart.vue'

const props = defineProps({
  id: { type: String, required: true }
})

const emit = defineEmits(['ws-status'])
const route = useRoute()
const { state, isEn, isLoggedIn } = useSiteStore()

const apiIndex = computed(() => {
  const n = Number(route.query.api)
  return Number.isInteger(n) && n >= 0 ? n : 0
})

const rangeOptions = [
  { hours: 0.167, zh: '10分钟', en: '10m' },
  { hours: 0.5, zh: '30分钟', en: '30m' },
  { hours: 1, zh: '1小时', en: '1h' },
  { hours: 6, zh: '6小时', en: '6h' },
  { hours: 12, zh: '12小时', en: '12h' },
  { hours: 24, zh: '24小时', en: '24h' },
  { hours: 48, zh: '2天', en: '2d' },
  { hours: 96, zh: '4天', en: '4d' },
  { hours: 168, zh: '7天', en: '7d' }
]

const loading = ref(true)
const historyLoading = ref(false)
const error = ref('')
const historyNotice = ref('')
const server = ref(null)
const historyRows = ref([])
const selectedHours = ref(0.167)
const wsTimedOut = ref(false)

let liveSock = null
let userPaused = false

const serverOnline = computed(() => isServerOnline(server.value))
const gpuList = computed(() => parseGpuInfo(server.value?.gpu_info))
const liveChannels = computed(() => getProbeChannels(server.value, state.config))

const historyTimestamps = computed(() =>
  historyRows.value.map((r) => normalizeTs(r.timestamp))
)

const isPremium = computed(() => state.style === 'premium')

const cpuRamSeries = computed(() => [
  {
    key: 'cpu',
    label: 'CPU',
    color: isPremium.value ? '#f2d28b' : '#b02e63',
    values: historyRows.value.map((r) => (r.cpu !== undefined ? Number(r.cpu) : null))
  },
  {
    key: 'ram',
    label: isEn.value ? 'RAM' : '内存',
    color: isPremium.value ? '#22c55e' : '#3b82f6',
    values: historyRows.value.map((r) => {
      const total = Number(r.ram_total || server.value?.ram_total || 0)
      if (!total || r.ram_used === undefined) return null
      return getUsagePercent(r.ram_used, total)
    })
  }
])

const netSpeedSeries = computed(() => [
  {
    key: 'in',
    label: isEn.value ? 'Download' : '下行',
    color: isPremium.value ? '#22c55e' : '#16a34a',
    values: historyRows.value.map((r) => (r.net_in_speed !== undefined ? Number(r.net_in_speed) : null))
  },
  {
    key: 'out',
    label: isEn.value ? 'Upload' : '上行',
    color: isPremium.value ? '#f2d28b' : '#ea580c',
    values: historyRows.value.map((r) => (r.net_out_speed !== undefined ? Number(r.net_out_speed) : null))
  }
])

const probeDefs = computed(() => [
  { key: 'ct', ping: 'ping_ct', loss: 'loss_ct', label: state.config?.custom_ct_name || '电信', color: '#16a34a' },
  { key: 'cu', ping: 'ping_cu', loss: 'loss_cu', label: state.config?.custom_cu_name || '联通', color: '#f59e0b' },
  { key: 'cm', ping: 'ping_cm', loss: 'loss_cm', label: state.config?.custom_cm_name || '移动', color: '#3b82f6' },
  { key: 'bd', ping: 'ping_bd', loss: 'loss_bd', label: state.config?.custom_bd_name || 'BGP', color: '#b02e63' },
  { key: 'n1', ping: 'ping_node_1', loss: 'loss_node_1', label: state.config?.node_1_name || 'Node 1', color: '#8b5cf6' },
  { key: 'n2', ping: 'ping_node_2', loss: 'loss_node_2', label: state.config?.node_2_name || 'Node 2', color: '#06b6d4' },
  { key: 'n3', ping: 'ping_node_3', loss: 'loss_node_3', label: state.config?.node_3_name || 'Node 3', color: '#ec4899' },
  { key: 'n4', ping: 'ping_node_4', loss: 'loss_node_4', label: state.config?.node_4_name || 'Node 4', color: '#84cc16' }
])

const latencySeries = computed(() =>
  probeDefs.value
    .filter((d) =>
      isProbeConfigured(server.value?.[d.ping]) ||
      historyRows.value.some((r) => isProbeConfigured(r?.[d.ping]))
    )
    .map((d) => ({
      key: d.key,
      label: d.label,
      color: d.color,
      values: historyRows.value.map((r) => {
        const v = r?.[d.ping]
        if (v === false || v === undefined) return false
        if (v === null) return null
        return Number(v)
      })
    }))
)

const lossSeries = computed(() =>
  probeDefs.value
    .filter((d) =>
      isProbeConfigured(server.value?.[d.loss]) ||
      historyRows.value.some((r) => isProbeConfigured(r?.[d.loss]))
    )
    .map((d) => ({
      key: `loss_${d.key}`,
      label: d.label,
      color: d.color,
      values: historyRows.value.map((r) => {
        const v = r?.[d.loss]
        if (v === false || v === undefined) return false
        if (v === null) return null
        return Number(v)
      })
    }))
)

const connSeries = computed(() => [
  {
    key: 'tcp',
    label: 'TCP',
    color: isPremium.value ? '#f2d28b' : '#3b82f6',
    values: historyRows.value.map((r) => (r.tcp_conn !== undefined ? Number(r.tcp_conn) : null))
  },
  {
    key: 'udp',
    label: 'UDP',
    color: isPremium.value ? '#94a3b8' : '#b02e63',
    values: historyRows.value.map((r) => (r.udp_conn !== undefined ? Number(r.udp_conn) : null))
  }
])

const hasDiskIoHistory = computed(() =>
  hasDiskIo(server.value?.disk) || historyRows.value.some((r) => hasDiskIo(r.disk))
)

const diskIoSeries = computed(() => [
  {
    key: 'read',
    label: isEn.value ? 'Read' : '读取',
    color: '#16a34a',
    values: historyRows.value.map((r) => (r.disk ? Number(r.disk.read_bps) || 0 : null))
  },
  {
    key: 'write',
    label: isEn.value ? 'Write' : '写入',
    color: isPremium.value ? '#f2d28b' : '#ea580c',
    values: historyRows.value.map((r) => (r.disk ? Number(r.disk.write_bps) || 0 : null))
  }
])

const gpuSeries = computed(() => {
  const names = new Map()
  for (const g of gpuList.value) names.set(String(g.id ?? g.name), g.name || `GPU ${g.id}`)
  for (const r of historyRows.value) {
    for (const g of parseGpuInfo(r.gpu_info)) {
      const k = String(g.id ?? g.name)
      if (!names.has(k)) names.set(k, g.name || `GPU ${g.id}`)
    }
  }
  const palette = ['#b02e63', '#f2d28b', '#16a34a', '#3b82f6']
  return [...names.entries()].map(([k, label], idx) => ({
    key: `gpu_${k}`,
    label,
    color: palette[idx % palette.length],
    values: historyRows.value.map((r) => {
      const hit = parseGpuInfo(r.gpu_info).find((g) => String(g.id ?? g.name) === k)
      return hit && hit.info !== null && hit.info !== undefined ? Number(hit.info) : null
    })
  }))
})

function formatPct(v) {
  const n = Number(v)
  return Number.isFinite(n) ? `${n.toFixed(1)}%` : '—'
}

function closeSocket() {
  if (liveSock) {
    liveSock.close()
    liveSock = null
  }
  emit('ws-status', { connected: false, state: 'closed' })
}

function connectSingleSocket() {
  closeSocket()
  if (userPaused || document.hidden || !props.id) return

  // Strictly subscribe to single serverId on detail page!
  liveSock = createLiveSocket({
    subscribe: props.id,
    apiIndex: apiIndex.value,
    timeoutMinutes: Number(state.config?.frontend_ws_timeout_minutes) || 0,
    onBatch: (samples) => {
      if (!server.value) return
      let cur = server.value
      for (const item of samples) {
        if (item.serverId !== props.id) continue
        cur = mergeServerMetrics(cur, {
          ...item.data,
          last_updated: Date.now(),
          timestamp: item.ts
        })
        // Append live point to 10-minute history view without refetching REST
        if (selectedHours.value === 0.167) {
          const nextRow = { ...cur, timestamp: item.ts }
          const rows = [...historyRows.value, nextRow]
          historyRows.value = rows.length > 300 ? rows.slice(-300) : rows
        }
      }
      server.value = cur
    },
    onStatus: (st) => emit('ws-status', st),
    onTimeout: () => {
      wsTimedOut.value = true
    }
  })
}

async function loadHistory(hours) {
  historyLoading.value = true
  historyNotice.value = ''
  const res = await fetchServerHistory(props.id, hours, {
    apiIndex: apiIndex.value,
    includeTurnstile: Boolean(state.config?.turnstile_enabled)
  })
  if (res.ok && Array.isArray(res.data)) {
    historyRows.value = res.data
    selectedHours.value = hours
  } else if (res.status === 401) {
    historyNotice.value = isEn.value
      ? 'Viewing history over 24 hours requires admin login (/admin#/admin).'
      : '查看 24 小时以上历史数据需要先登录管理后台（/admin#/admin）。'
  } else {
    historyNotice.value = res.error || (isEn.value ? 'Failed to load history' : '加载历史数据失败')
  }
  historyLoading.value = false
}

async function selectHours(hours) {
  if (hours === selectedHours.value) return
  await loadHistory(hours)
}

async function loadDetailAndHistory() {
  loading.value = true
  error.value = ''

  const [detailRes, histRes] = await Promise.all([
    fetchServerDetail(props.id, {
      apiIndex: apiIndex.value,
      includeTurnstile: Boolean(state.config?.turnstile_enabled)
    }),
    fetchServerHistory(props.id, selectedHours.value, {
      apiIndex: apiIndex.value,
      includeTurnstile: Boolean(state.config?.turnstile_enabled)
    })
  ])

  if (!detailRes.ok || !detailRes.data) {
    error.value = detailRes.error || 'Server not found'
    loading.value = false
    return
  }

  server.value = detailRes.data
  if (histRes.ok && Array.isArray(histRes.data)) {
    historyRows.value = histRes.data
  }
  loading.value = false
  connectSingleSocket()
}

function dismissTimeout() {
  wsTimedOut.value = false
  userPaused = true
  closeSocket()
}

function resumeSocket() {
  wsTimedOut.value = false
  userPaused = false
  loadDetailAndHistory()
}

function onVisibilityChange() {
  if (document.hidden) {
    closeSocket()
  } else if (!userPaused && !wsTimedOut.value) {
    loadDetailAndHistory()
  }
}

function hideImg(e) {
  e.target.style.display = 'none'
}

watch(() => props.id, () => {
  selectedHours.value = 0.167
  loadDetailAndHistory()
})

onMounted(() => {
  document.addEventListener('visibilitychange', onVisibilityChange)
  loadDetailAndHistory()
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange)
  closeSocket()
})
</script>
