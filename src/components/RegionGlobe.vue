<template>
  <div
    ref="wrapRef"
    class="globe-wrap"
    :class="[theme === 'premium' ? 'globe-premium' : 'globe-meow', { dragging: isDragging }]"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
  >
    <canvas ref="canvasRef" class="globe-canvas"></canvas>

    <!-- Floating region pins -->
    <div class="globe-pins" aria-hidden="false">
      <button
        v-for="pin in projectedPins"
        :key="pin.code"
        type="button"
        class="globe-pin"
        :class="{ active: selectedRegion === pin.code, back: pin.z < 0 }"
        :style="{ left: `${pin.x}px`, top: `${pin.y}px`, opacity: pin.opacity }"
        @pointerdown.stop
        @click.stop="$emit('select-region', selectedRegion === pin.code ? '' : pin.code)"
      >
        <img v-if="pin.flag" :src="pin.flag" :alt="pin.code" class="pin-flag" @error="onImgError" />
        <span class="pin-name">{{ pin.label }}</span>
        <span class="pin-count">{{ pin.count }}</span>
      </button>
    </div>

    <div v-if="showHint" class="globe-hint">
      {{ isEn ? 'Drag globe · Click region' : '拖动地球查看地区' }}
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { CONTINENT_POLYGONS, getRegionCoords, getRegionLabel } from '../utils/geo'
import { getFlagUrl } from '../utils/config'

const props = defineProps({
  regions: { type: Array, default: () => [] }, // [{ code, count, online }]
  theme: { type: String, default: 'meow' },
  selectedRegion: { type: String, default: '' },
  isEn: { type: Boolean, default: false },
  compact: { type: Boolean, default: false },
  showHint: { type: Boolean, default: false }
})

defineEmits(['select-region'])

const wrapRef = ref(null)
const canvasRef = ref(null)
const isDragging = ref(false)
const projectedPins = ref([])

let width = 260
let height = 220
let rotLon = 105 // degrees centered around Asia-Pacific / US
let rotLat = 18
let dragStartX = 0
let dragStartY = 0
let dragStartLon = 0
let dragStartLat = 0
let animId = null
let lastFrame = 0
let resizeObserver = null

const prefersReducedMotion = typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const enrichedRegions = computed(() =>
  (props.regions || []).slice(0, 14).map((r) => {
    const coords = getRegionCoords(r.code)
    return {
      code: r.code,
      count: r.count,
      online: r.online,
      lat: coords.lat,
      lon: coords.lon,
      label: getRegionLabel(r.code, props.isEn),
      flag: getFlagUrl(r.code)
    }
  })
)

function projectPoint(latDeg, lonDeg, cx, cy, radius) {
  const lat = (latDeg * Math.PI) / 180
  const lon = ((lonDeg - rotLon) * Math.PI) / 180
  const tilt = (rotLat * Math.PI) / 180

  const x0 = Math.cos(lat) * Math.sin(lon)
  const y0 = Math.sin(lat)
  const z0 = Math.cos(lat) * Math.cos(lon)

  const y1 = y0 * Math.cos(tilt) - z0 * Math.sin(tilt)
  const z1 = y0 * Math.sin(tilt) + z0 * Math.cos(tilt)

  return {
    x: cx + x0 * radius,
    y: cy - y1 * radius,
    z: z1
  }
}

function drawFrame(now) {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
  }

  ctx.save()
  ctx.scale(dpr, dpr)
  ctx.clearRect(0, 0, width, height)

  const cx = width / 2
  const cy = props.showHint ? (height - 14) / 2 : height / 2
  const radius = Math.max(48, Math.min(width, props.showHint ? height - 24 : height) * (props.compact ? 0.39 : 0.37))
  const isPremium = props.theme === 'premium'

  // Outer aura
  const aura = ctx.createRadialGradient(cx, cy, radius * 0.65, cx, cy, radius * 1.38)
  if (isPremium) {
    aura.addColorStop(0, 'rgba(216, 180, 106, 0.16)')
    aura.addColorStop(0.65, 'rgba(216, 180, 106, 0.04)')
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)')
  } else {
    aura.addColorStop(0, 'rgba(249, 203, 218, 0.45)')
    aura.addColorStop(0.7, 'rgba(252, 228, 236, 0.15)')
    aura.addColorStop(1, 'rgba(255, 255, 255, 0)')
  }
  ctx.fillStyle = aura
  ctx.beginPath()
  ctx.arc(cx, cy, radius * 1.38, 0, Math.PI * 2)
  ctx.fill()

  // Orbital rings
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(-0.28)
  ctx.strokeStyle = isPremium ? 'rgba(216, 180, 106, 0.28)' : 'rgba(176, 46, 99, 0.2)'
  ctx.lineWidth = 1
  ctx.setLineDash([4, 5])
  ctx.beginPath()
  ctx.ellipse(0, 0, radius * 1.24, radius * 0.44, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.rotate(0.62)
  ctx.strokeStyle = isPremium ? 'rgba(242, 210, 139, 0.18)' : 'rgba(168, 85, 247, 0.2)'
  ctx.beginPath()
  ctx.ellipse(0, 0, radius * 1.18, radius * 0.38, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.restore()

  // Sphere fill
  const sphereGrad = ctx.createRadialGradient(
    cx - radius * 0.32,
    cy - radius * 0.32,
    radius * 0.12,
    cx,
    cy,
    radius
  )
  if (isPremium) {
    sphereGrad.addColorStop(0, '#1d1a14')
    sphereGrad.addColorStop(0.6, '#100f0d')
    sphereGrad.addColorStop(1, '#070707')
  } else {
    sphereGrad.addColorStop(0, '#fff4f8')
    sphereGrad.addColorStop(0.55, '#fce4ec')
    sphereGrad.addColorStop(1, '#f4bcd0')
  }

  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.fillStyle = sphereGrad
  ctx.fill()
  ctx.clip()

  // Graticule grid
  ctx.strokeStyle = isPremium ? 'rgba(216, 180, 106, 0.13)' : 'rgba(176, 46, 99, 0.11)'
  ctx.lineWidth = 0.75
  for (let lat = -60; lat <= 60; lat += 30) {
    ctx.beginPath()
    let started = false
    for (let lon = -180; lon <= 180; lon += 6) {
      const p = projectPoint(lat, lon, cx, cy, radius)
      if (p.z >= 0) {
        if (!started) { ctx.moveTo(p.x, p.y); started = true }
        else ctx.lineTo(p.x, p.y)
      } else {
        started = false
      }
    }
    ctx.stroke()
  }
  for (let lon = -180; lon < 180; lon += 30) {
    ctx.beginPath()
    let started = false
    for (let lat = -84; lat <= 84; lat += 6) {
      const p = projectPoint(lat, lon, cx, cy, radius)
      if (p.z >= 0) {
        if (!started) { ctx.moveTo(p.x, p.y); started = true }
        else ctx.lineTo(p.x, p.y)
      } else {
        started = false
      }
    }
    ctx.stroke()
  }

  // Continents
  for (const poly of CONTINENT_POLYGONS) {
    ctx.beginPath()
    let started = false
    let visibleCount = 0
    for (const [lon, lat] of poly) {
      const p = projectPoint(lat, lon, cx, cy, radius)
      if (p.z > -0.15) {
        visibleCount++
        if (!started) { ctx.moveTo(p.x, p.y); started = true }
        else ctx.lineTo(p.x, p.y)
      } else {
        started = false
      }
    }
    if (visibleCount > 2) {
      ctx.fillStyle = isPremium ? 'rgba(216, 180, 106, 0.14)' : 'rgba(255, 255, 255, 0.65)'
      ctx.fill()
      ctx.strokeStyle = isPremium ? 'rgba(242, 210, 139, 0.55)' : 'rgba(176, 46, 99, 0.35)'
      ctx.lineWidth = isPremium ? 1.15 : 1
      ctx.stroke()
    }
  }

  // Arcs between visible regions
  const regs = enrichedRegions.value
  const projList = regs.map((r) => ({ ...r, ...projectPoint(r.lat, r.lon, cx, cy, radius) }))

  if (projList.length > 1) {
    for (let i = 0; i < projList.length - 1; i++) {
      const a = projList[i]
      const b = projList[(i + 1) % projList.length]
      if (a.z < -0.1 && b.z < -0.1) continue
      const mx = (a.x + b.x) / 2
      const my = (a.y + b.y) / 2 - 22
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.quadraticCurveTo(mx, my, b.x, b.y)
      ctx.strokeStyle = isPremium ? 'rgba(242, 210, 139, 0.42)' : 'rgba(168, 85, 247, 0.42)'
      ctx.lineWidth = 1.1
      ctx.stroke()
    }
  }

  // Node beacons
  const pulse = (Math.sin(now / 420) + 1) * 0.5
  for (const pt of projList) {
    if (pt.z < -0.05) continue
    ctx.beginPath()
    ctx.arc(pt.x, pt.y, 4 + pulse * 4, 0, Math.PI * 2)
    ctx.fillStyle = isPremium
      ? `rgba(242, 210, 139, ${0.18 + pulse * 0.18})`
      : `rgba(176, 46, 99, ${0.16 + pulse * 0.16})`
    ctx.fill()

    ctx.beginPath()
    ctx.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2)
    ctx.fillStyle = isPremium ? '#f2d28b' : '#b02e63'
    ctx.fill()
    ctx.strokeStyle = isPremium ? '#0b0b0b' : '#ffffff'
    ctx.lineWidth = 1.2
    ctx.stroke()
  }

  ctx.restore()

  // Sphere border rim
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.strokeStyle = isPremium ? 'rgba(216, 180, 106, 0.55)' : 'rgba(176, 46, 99, 0.22)'
  ctx.lineWidth = isPremium ? 1.3 : 1
  ctx.stroke()

  ctx.restore()

  // Update floating labels (clamped inside container)
  const padX = props.compact ? 38 : 54
  const padY = 16
  projectedPins.value = projList.map((pt) => {
    const x = Math.max(padX, Math.min(width - padX, pt.x))
    const y = Math.max(padY, Math.min(height - (props.showHint ? 32 : 16), pt.y - 14))
    const opacity = pt.z >= 0 ? 1 : Math.max(0.28, 0.6 + pt.z * 0.4)
    return {
      code: pt.code,
      label: props.compact ? pt.code : pt.label,
      count: pt.count,
      flag: pt.flag,
      x,
      y,
      z: pt.z,
      opacity
    }
  })
}

function tick(now) {
  if (!lastFrame) lastFrame = now
  const dt = Math.min(50, now - lastFrame)
  lastFrame = now
  if (!isDragging.value && !prefersReducedMotion && !document.hidden) {
    rotLon = (rotLon + dt * 0.008) % 360
  }
  drawFrame(now)
  animId = requestAnimationFrame(tick)
}

function onPointerDown(e) {
  isDragging.value = true
  dragStartX = e.clientX
  dragStartY = e.clientY
  dragStartLon = rotLon
  dragStartLat = rotLat
  e.currentTarget?.setPointerCapture?.(e.pointerId)
}

function onPointerMove(e) {
  if (!isDragging.value) return
  const dx = e.clientX - dragStartX
  const dy = e.clientY - dragStartY
  rotLon = (dragStartLon - dx * 0.45) % 360
  rotLat = Math.max(-55, Math.min(55, dragStartLat + dy * 0.35))
}

function onPointerUp() {
  isDragging.value = false
}

function onImgError(e) {
  e.target.style.display = 'none'
}

function measure() {
  if (!wrapRef.value) return
  const rect = wrapRef.value.getBoundingClientRect()
  if (rect.width > 0) width = rect.width
  if (rect.height > 0) height = rect.height
}

// Center initial rotation toward first active region if available
watch(
  () => enrichedRegions.value.length,
  (len) => {
    if (len > 0 && !isDragging.value) {
      rotLon = enrichedRegions.value[0].lon
    }
  },
  { immediate: true }
)

onMounted(() => {
  measure()
  if (typeof ResizeObserver !== 'undefined' && wrapRef.value) {
    resizeObserver = new ResizeObserver(() => measure())
    resizeObserver.observe(wrapRef.value)
  }
  animId = requestAnimationFrame(tick)
})

onBeforeUnmount(() => {
  if (animId) cancelAnimationFrame(animId)
  if (resizeObserver) resizeObserver.disconnect()
})
</script>
