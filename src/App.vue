<template>
  <div class="app-shell" :class="styleClass">
    <TopBar
      :ws-connected="wsConnected"
      :ws-state="wsState"
      :show-view-controls="isDashboard"
    />

    <!-- Global Turnstile Gate (only rendered when turnstile_enabled === true and not yet verified) -->
    <main v-if="state.turnstileRequired" class="gate-container">
      <div class="gate-card">
        <div class="gate-badge">{{ isEn ? 'Security Verification' : '安全验证' }}</div>
        <h2>{{ state.config?.site_title || 'Server Monitor' }}</h2>
        <p class="gate-desc">
          {{ isEn ? 'Please complete the human verification to view live telemetry.' : '请完成人机验证以查看实时监控状态。' }}
        </p>
        <div ref="turnstileEl" class="turnstile-box"></div>
        <p v-if="turnstileErr" class="gate-error">{{ turnstileErr }}</p>
      </div>
    </main>

    <!-- Initialization Error -->
    <main v-else-if="state.error" class="gate-container">
      <div class="gate-card">
        <h2>{{ isEn ? 'Unable to load monitor configuration' : '无法加载监控配置' }}</h2>
        <p class="gate-error">{{ state.error }}</p>
        <button type="button" class="retry-btn" @click="retryInit">
          {{ isEn ? 'Retry' : '重新加载' }}
        </button>
      </div>
    </main>

    <!-- Initial Loading Skeleton -->
    <main v-else-if="!state.initialized || state.loading" class="gate-container">
      <div class="loading-spinner-wrap">
        <div class="spinner"></div>
        <span>{{ isEn ? 'Connecting to telemetry...' : '正在连接监控数据...' }}</span>
      </div>
    </main>

    <!-- Main Content -->
    <main v-else class="page-main">
      <router-view
        @ws-status="handleWsStatus"
      />
    </main>

    <SiteFooter />
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useSiteStore } from './composables/useSiteStore'
import { loadTurnstileScript } from './composables/useTurnstile'
import TopBar from './components/TopBar.vue'
import SiteFooter from './components/SiteFooter.vue'

const route = useRoute()
const { state, isEn, initSiteConfig, verifyGlobalTurnstile } = useSiteStore()

const wsConnected = ref(false)
const wsState = ref('idle')
const turnstileEl = ref(null)
const turnstileErr = ref('')
let widgetId = null

const isDashboard = computed(() => route.name === 'dashboard')
const styleClass = computed(() => (state.style === 'premium' ? 'style-premium' : 'style-meow'))

function handleWsStatus(payload) {
  wsConnected.value = Boolean(payload?.connected)
  wsState.value = payload?.state || 'idle'
}

async function mountTurnstileWidget() {
  if (!state.turnstileRequired || !state.turnstileSiteKey) return
  await nextTick()
  if (!turnstileEl.value) return
  turnstileErr.value = ''
  try {
    const turnstile = await loadTurnstileScript()
    if (widgetId !== null) {
      try { turnstile.remove(widgetId) } catch {}
      widgetId = null
    }
    widgetId = turnstile.render(turnstileEl.value, {
      sitekey: state.turnstileSiteKey,
      theme: state.style === 'premium' ? 'dark' : 'light',
      callback: async (token) => {
        const ok = await verifyGlobalTurnstile(token)
        if (!ok) {
          turnstileErr.value = isEn.value ? 'Verification failed, please try again.' : '验证失败，请重试。'
          if (widgetId !== null) {
            try { turnstile.reset(widgetId) } catch {}
          }
        }
      },
      'error-callback': () => {
        turnstileErr.value = isEn.value ? 'Turnstile widget failed to load.' : '人机验证组件加载异常，请刷新重试。'
      }
    })
  } catch (e) {
    turnstileErr.value = e?.message || 'Failed to load Turnstile'
  }
}

async function retryInit() {
  await initSiteConfig(true)
}

watch(
  () => [state.turnstileRequired, state.turnstileSiteKey, state.style],
  ([req]) => {
    if (req) mountTurnstileWidget()
  }
)

onMounted(async () => {
  await initSiteConfig()
  if (state.turnstileRequired) {
    await mountTurnstileWidget()
  }
})
</script>
