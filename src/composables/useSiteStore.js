import { reactive, computed } from 'vue'
import { fetchConfigs } from '../utils/api.js'
import {
  STORAGE_KEYS,
  getJwtToken,
  setTurnstileToken,
  getTurnstileVerified,
  clearTurnstileCache,
  registerHttpHandlers,
  redirectToAdmin
} from '../utils/http.js'

const FIXED_STYLE = typeof __THEME_VARIANT__ !== 'undefined' && __THEME_VARIANT__ === 'premium'
  ? 'premium'
  : 'meow'

const state = reactive({
  initialized: false,
  loading: false,
  error: '',
  config: null,
  configsByBase: [],
  // Fixed at build time: admin chooses Meow Light or Premium Black-Gold in /admin#/admin
  style: FIXED_STYLE,
  viewMode: 'card',
  speedUnit: 'bytes',
  lang: 'zh',
  turnstileRequired: false,
  turnstileSiteKey: '',
  turnstileVerified: false
})

function readStorage(key, fallback = '') {
  try {
    return localStorage.getItem(key) || fallback
  } catch {
    return fallback
  }
}

function writeStorage(key, val) {
  try {
    if (val) localStorage.setItem(key, val)
    else localStorage.removeItem(key)
  } catch {}
}

function resolveInitialLang(defaultLang) {
  const saved = readStorage(STORAGE_KEYS.LANG_PREF, '')
  if (saved === 'en' || saved === 'zh') return saved
  if (defaultLang === 'en') return 'en'
  if (defaultLang === 'zh' || defaultLang === 'zh-CN' || defaultLang === 'zh-TW') return 'zh'
  const nav = typeof navigator !== 'undefined' ? (navigator.language || 'zh').toLowerCase() : 'zh'
  return nav.startsWith('zh') ? 'zh' : 'en'
}

let initPromise = null

export function useSiteStore() {
  const isEn = computed(() => state.lang === 'en')
  const isLoggedIn = computed(() => Boolean(state.config?.authorization || getJwtToken()))

  registerHttpHandlers({
    onUnauthorized: () => {
      if (state.config && !state.config.is_public) {
        redirectToAdmin()
      }
    },
    onForbidden: () => {
      if (state.config?.turnstile_enabled) {
        clearTurnstileCache()
        state.turnstileVerified = false
        state.turnstileRequired = true
      }
    }
  })

  async function initSiteConfig(force = false) {
    if (state.initialized && !force) return state.config
    if (initPromise && !force) return initPromise

    state.loading = true
    state.error = ''

    initPromise = (async () => {
      const hasCachedVerified = Boolean(getTurnstileVerified())
      let results = await fetchConfigs({ includeTurnstile: hasCachedVerified })

      if (hasCachedVerified && results.some((r) => r.status === 403)) {
        clearTurnstileCache()
        results = await fetchConfigs({ includeTurnstile: false })
      }

      const okResults = results.filter((r) => r.ok && r.data)
      if (okResults.length === 0) {
        state.error = results[0]?.error || 'Failed to load /api/config'
        state.loading = false
        initPromise = null
        return null
      }

      const primary = okResults[0].data
      state.configsByBase = results
      state.config = primary

      if (primary.site_title && typeof document !== 'undefined') {
        document.title = primary.site_title
      }

      state.lang = resolveInitialLang(primary.default_language)

      const savedView = readStorage(STORAGE_KEYS.VIEW_PREF, '')
      const optsView = primary.theme_options?.viewMode
      if (['card', 'compact', 'table'].includes(savedView)) {
        state.viewMode = savedView
      } else if (['card', 'compact', 'table'].includes(optsView)) {
        state.viewMode = optsView
      }

      const savedUnit = readStorage(STORAGE_KEYS.SPEED_UNIT, '')
      const optsUnit = primary.theme_options?.speedUnit
      if (savedUnit === 'bytes' || savedUnit === 'bits') {
        state.speedUnit = savedUnit
      } else if (optsUnit === 'bytes' || optsUnit === 'bits') {
        state.speedUnit = optsUnit
      }

      const globalTurnstile = primary.turnstile_enabled === true || primary.turnstile_enabled === 'true'
      state.turnstileSiteKey = String(primary.turnstile_site_key || '').trim()
      if (globalTurnstile && state.turnstileSiteKey) {
        state.turnstileVerified = primary.verified === true && Boolean(getTurnstileVerified())
        state.turnstileRequired = !state.turnstileVerified
      } else {
        state.turnstileRequired = false
        state.turnstileVerified = true
      }

      if (primary.is_public === false && !primary.authorization) {
        state.initialized = true
        state.loading = false
        redirectToAdmin()
        return primary
      }

      state.initialized = true
      state.loading = false
      return primary
    })()

    return initPromise
  }

  async function verifyGlobalTurnstile(token) {
    if (!token) return false
    setTurnstileToken(token)
    const results = await fetchConfigs({ includeTurnstile: true })
    const primary = results.find((r) => r.ok && r.data)?.data
    if (primary && (primary.verified === true || primary.turnstile_verified)) {
      state.config = { ...state.config, ...primary }
      state.turnstileVerified = true
      state.turnstileRequired = false
      if (primary.is_public === false && !primary.authorization) {
        redirectToAdmin()
      }
      return true
    }
    clearTurnstileCache()
    return false
  }

  function setViewMode(mode) {
    if (!['card', 'compact', 'table'].includes(mode)) return
    state.viewMode = mode
    writeStorage(STORAGE_KEYS.VIEW_PREF, mode)
  }

  function toggleSpeedUnit() {
    state.speedUnit = state.speedUnit === 'bytes' ? 'bits' : 'bytes'
    writeStorage(STORAGE_KEYS.SPEED_UNIT, state.speedUnit)
  }

  function toggleLang() {
    state.lang = state.lang === 'zh' ? 'en' : 'zh'
    writeStorage(STORAGE_KEYS.LANG_PREF, state.lang)
  }

  return {
    state,
    isEn,
    isLoggedIn,
    initSiteConfig,
    verifyGlobalTurnstile,
    setViewMode,
    toggleSpeedUnit,
    toggleLang
  }
}
