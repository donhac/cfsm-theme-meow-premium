<template>
  <svg
    class="sparkline-svg"
    :viewBox="`0 0 ${vbWidth} ${vbHeight}`"
    preserveAspectRatio="none"
    role="img"
    :aria-label="label"
  >
    <defs>
      <linearGradient :id="gradId" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" :stop-color="color" :stop-opacity="fillOpacity" />
        <stop offset="100%" :stop-color="color" stop-opacity="0.02" />
      </linearGradient>
    </defs>

    <!-- Bar mode -->
    <template v-if="mode === 'bars'">
      <rect
        v-for="(bar, idx) in barItems"
        :key="idx"
        :x="bar.x"
        :y="bar.y"
        :width="bar.w"
        :height="bar.h"
        :rx="barRadius"
        :fill="bar.highlight ? highlightColor : color"
        :fill-opacity="bar.highlight ? 0.95 : 0.45"
      />
    </template>

    <!-- Line / Area / Dual-line mode -->
    <template v-else>
      <path v-if="areaPath" :d="areaPath" :fill="`url(#${gradId})`" />
      <path
        v-if="primaryPath"
        :d="primaryPath"
        fill="none"
        :stroke="color"
        :stroke-width="strokeWidth"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path
        v-if="secondaryPath"
        :d="secondaryPath"
        fill="none"
        :stroke="secondaryColor"
        :stroke-width="strokeWidth"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </template>
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  values: { type: Array, default: () => [] },
  secondaryValues: { type: Array, default: () => [] },
  mode: { type: String, default: 'area' }, // 'area' | 'line' | 'dual' | 'bars'
  color: { type: String, default: '#b02e63' },
  secondaryColor: { type: String, default: '#ea580c' },
  highlightColor: { type: String, default: '#f2d28b' },
  fillOpacity: { type: Number, default: 0.24 },
  strokeWidth: { type: Number, default: 1.8 },
  vbWidth: { type: Number, default: 180 },
  vbHeight: { type: Number, default: 44 },
  barRadius: { type: Number, default: 2.5 },
  label: { type: String, default: 'sparkline' }
})

const gradId = `sg-${Math.random().toString(36).slice(2, 9)}`

const maxValue = computed(() => {
  const all = [...(props.values || []), ...(props.secondaryValues || [])]
    .filter((v) => v !== null && v !== undefined && Number.isFinite(Number(v)))
    .map(Number)
  if (all.length === 0) return 1
  return Math.max(1, ...all) * 1.1
})

function buildLinePath(arr, maxVal) {
  const nums = Array.isArray(arr) ? arr : []
  if (nums.length === 0) return ''
  const w = props.vbWidth
  const h = props.vbHeight
  const padY = 4
  const usableH = h - padY * 2
  const stepX = nums.length > 1 ? w / (nums.length - 1) : w

  let d = ''
  let penDown = false
  nums.forEach((raw, idx) => {
    if (raw === null || raw === undefined || raw === false || !Number.isFinite(Number(raw))) {
      penDown = false
      return
    }
    const x = nums.length === 1 ? w / 2 : idx * stepX
    const ratio = Math.max(0, Math.min(1, Number(raw) / maxVal))
    const y = h - padY - ratio * usableH
    d += penDown ? ` L ${x.toFixed(1)} ${y.toFixed(1)}` : ` M ${x.toFixed(1)} ${y.toFixed(1)}`
    penDown = true
  })
  return d.trim()
}

const primaryPath = computed(() => buildLinePath(props.values, maxValue.value))
const secondaryPath = computed(() =>
  props.secondaryValues?.length ? buildLinePath(props.secondaryValues, maxValue.value) : ''
)

const areaPath = computed(() => {
  if (props.mode !== 'area' || !primaryPath.value) return ''
  const nums = (props.values || []).filter((v) => v !== null && v !== undefined && Number.isFinite(Number(v)))
  if (nums.length < 2) return ''
  return `${primaryPath.value} L ${props.vbWidth} ${props.vbHeight} L 0 ${props.vbHeight} Z`
})

const barItems = computed(() => {
  if (props.mode !== 'bars') return []
  const arr = (props.values || []).map((v) => (Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0))
  if (arr.length === 0) return []
  const max = Math.max(1, ...arr)
  const gap = 4
  const totalGap = gap * Math.max(0, arr.length - 1)
  const bw = Math.max(4, (props.vbWidth - totalGap) / arr.length)
  return arr.map((v, idx) => {
    const h = Math.max(4, (v / max) * (props.vbHeight - 4))
    return {
      x: idx * (bw + gap),
      y: props.vbHeight - h,
      w: bw,
      h,
      highlight: idx === arr.length - 1
    }
  })
})
</script>
