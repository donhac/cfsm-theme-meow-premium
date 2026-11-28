<template>
  <div class="hchart-card">
    <div class="hchart-head">
      <div class="hchart-title-wrap">
        <h3 class="hchart-title">{{ title }}</h3>
        <span v-if="subtitle" class="hchart-sub">{{ subtitle }}</span>
      </div>
      <div class="hchart-legend">
        <button
          v-for="s in series"
          :key="s.key"
          type="button"
          class="legend-pill"
          :class="{ muted: hiddenKeys.has(s.key) }"
          @click="toggleSeries(s.key)"
        >
          <i class="legend-dot" :style="{ background: s.color }"></i>
          <span>{{ s.label }}</span>
        </button>
      </div>
    </div>

    <div v-if="!hasAnyData" class="hchart-empty">
      {{ isEn ? 'No data available in this time range' : '该时间段暂无监控数据' }}
    </div>

    <div
      v-else
      ref="boxRef"
      class="hchart-stage"
      @mousemove="onMouseMove"
      @mouseleave="hoverIdx = -1"
    >
      <svg class="hchart-svg" :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none">
        <!-- Horizontal grid lines -->
        <g v-for="(tick, i) in yTicks" :key="i">
          <line
            :x1="PAD_L"
            :x2="W - PAD_R"
            :y1="tick.y"
            :y2="tick.y"
            class="hchart-grid"
          />
        </g>

        <!-- Series lines & fills -->
        <g v-for="s in renderedSeries" :key="s.key">
          <path
            v-if="s.areaPath && renderedSeries.length === 1"
            :d="s.areaPath"
            :fill="s.color"
            fill-opacity="0.14"
          />
          <path
            v-if="s.linePath"
            :d="s.linePath"
            fill="none"
            :stroke="s.color"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </g>

        <!-- Hover crosshair -->
        <line
          v-if="hoverPoint"
          :x1="hoverPoint.x"
          :x2="hoverPoint.x"
          :y1="PAD_T"
          :y2="H - PAD_B"
          class="hchart-crosshair"
        />
        <circle
          v-for="dot in hoverDots"
          :key="dot.key"
          :cx="dot.x"
          :cy="dot.y"
          r="3.8"
          :fill="dot.color"
          class="hchart-dot"
        />
      </svg>

      <!-- Y-axis labels -->
      <div class="hchart-yaxis">
        <span v-for="(tick, i) in yTicks" :key="i">{{ tick.label }}</span>
      </div>

      <!-- X-axis labels -->
      <div class="hchart-xaxis">
        <span v-for="(lbl, i) in xLabels" :key="i">{{ lbl }}</span>
      </div>

      <!-- Hover tooltip -->
      <div
        v-if="hoverPoint"
        class="hchart-tooltip"
        :style="{ left: `${Math.min(72, Math.max(6, hoverPoint.pctX))}%` }"
      >
        <div class="tt-time">{{ hoverPoint.timeText }}</div>
        <div v-for="row in hoverPoint.rows" :key="row.key" class="tt-row">
          <span class="tt-name">
            <i class="legend-dot" :style="{ background: row.color }"></i>
            {{ row.label }}
          </span>
          <strong class="tt-val tabular">{{ row.valueText }}</strong>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'

const props = defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  timestamps: { type: Array, default: () => [] },
  // [{ key, label, color, values: Array<number|null|false|undefined>, formatter?: fn }]
  series: { type: Array, default: () => [] },
  unitFormatter: { type: Function, default: (v) => String(Math.round(v)) },
  maxFixed: { type: Number, default: 0 },
  isEn: { type: Boolean, default: false }
})

const W = 680
const H = 200
const PAD_L = 8
const PAD_R = 8
const PAD_T = 12
const PAD_B = 12

const boxRef = ref(null)
const hoverIdx = ref(-1)
const hiddenKeys = reactive(new Set())

function toggleSeries(key) {
  if (hiddenKeys.has(key)) hiddenKeys.delete(key)
  else if (props.series.length - hiddenKeys.size > 1) hiddenKeys.add(key)
}

const activeSeries = computed(() =>
  (props.series || []).filter((s) => !hiddenKeys.has(s.key))
)

const hasAnyData = computed(() => {
  if (!props.timestamps?.length) return false
  return activeSeries.value.some((s) =>
    (s.values || []).some((v) => v !== false && v !== undefined)
  )
})

const yMax = computed(() => {
  if (props.maxFixed > 0) return props.maxFixed
  let max = 0
  for (const s of activeSeries.value) {
    for (const v of s.values || []) {
      if (v === null || v === false || v === undefined) continue
      const n = Number(v)
      if (Number.isFinite(n) && n > max) max = n
    }
  }
  return max > 0 ? max * 1.15 : 10
})

const yTicks = computed(() => {
  const max = yMax.value
  const usableH = H - PAD_T - PAD_B
  return [1, 0.5, 0].map((ratio) => ({
    y: PAD_T + (1 - ratio) * usableH,
    label: props.unitFormatter(max * ratio)
  }))
})

const renderedSeries = computed(() => {
  const n = props.timestamps.length
  const usableW = W - PAD_L - PAD_R
  const usableH = H - PAD_T - PAD_B
  const max = yMax.value

  return activeSeries.value.map((s) => {
    let d = ''
    let penDown = false
    let firstX = null
    let lastX = null

    for (let i = 0; i < n; i++) {
      const raw = s.values?.[i]
      if (raw === null || raw === false || raw === undefined || !Number.isFinite(Number(raw))) {
        penDown = false
        continue
      }
      const x = n > 1 ? PAD_L + (i / (n - 1)) * usableW : PAD_L + usableW / 2
      const ratio = Math.max(0, Math.min(1, Number(raw) / max))
      const y = PAD_T + (1 - ratio) * usableH
      if (firstX === null) firstX = x
      lastX = x
      d += penDown ? ` L ${x.toFixed(1)} ${y.toFixed(1)}` : ` M ${x.toFixed(1)} ${y.toFixed(1)}`
      penDown = true
    }

    const linePath = d.trim()
    const areaPath = linePath && firstX !== null && lastX !== null && firstX !== lastX
      ? `${linePath} L ${lastX.toFixed(1)} ${H - PAD_B} L ${firstX.toFixed(1)} ${H - PAD_B} Z`
      : ''

    return { ...s, linePath, areaPath }
  })
})

function formatShortTime(ts) {
  const d = new Date(ts)
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mi = String(d.getMinutes()).padStart(2, '0')
  const span = props.timestamps.length > 1
    ? props.timestamps[props.timestamps.length - 1] - props.timestamps[0]
    : 0
  return span > 86400000 ? `${mm}-${dd} ${hh}:${mi}` : `${hh}:${mi}`
}

const xLabels = computed(() => {
  const arr = props.timestamps || []
  if (arr.length === 0) return []
  if (arr.length === 1) return [formatShortTime(arr[0])]
  const indices = [0, Math.floor(arr.length * 0.33), Math.floor(arr.length * 0.66), arr.length - 1]
  return [...new Set(indices)].map((idx) => formatShortTime(arr[idx]))
})

const hoverPoint = computed(() => {
  const idx = hoverIdx.value
  const n = props.timestamps.length
  if (idx < 0 || idx >= n) return null
  const usableW = W - PAD_L - PAD_R
  const x = n > 1 ? PAD_L + (idx / (n - 1)) * usableW : PAD_L + usableW / 2
  const rows = activeSeries.value.map((s) => {
    const raw = s.values?.[idx]
    let valueText = '—'
    if (raw === null) {
      valueText = props.isEn ? 'Timeout' : '超时'
    } else if (raw !== false && raw !== undefined && Number.isFinite(Number(raw))) {
      valueText = s.formatter ? s.formatter(Number(raw)) : props.unitFormatter(Number(raw))
    }
    return { key: s.key, label: s.label, color: s.color, valueText }
  })
  return {
    x,
    pctX: (x / W) * 100,
    timeText: new Date(props.timestamps[idx]).toLocaleString(),
    rows
  }
})

const hoverDots = computed(() => {
  const idx = hoverIdx.value
  const n = props.timestamps.length
  if (idx < 0 || idx >= n) return []
  const usableW = W - PAD_L - PAD_R
  const usableH = H - PAD_T - PAD_B
  const max = yMax.value
  const x = n > 1 ? PAD_L + (idx / (n - 1)) * usableW : PAD_L + usableW / 2

  return activeSeries.value
    .map((s) => {
      const raw = s.values?.[idx]
      if (raw === null || raw === false || raw === undefined || !Number.isFinite(Number(raw))) return null
      const ratio = Math.max(0, Math.min(1, Number(raw) / max))
      return { key: s.key, color: s.color, x, y: PAD_T + (1 - ratio) * usableH }
    })
    .filter(Boolean)
})

function onMouseMove(e) {
  if (!boxRef.value || !props.timestamps.length) return
  const rect = boxRef.value.getBoundingClientRect()
  const rel = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
  hoverIdx.value = Math.round(rel * (props.timestamps.length - 1))
}
</script>
