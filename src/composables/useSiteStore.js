import { reactive, computed } from 'vue'
import { fetchConfigs, saveThemeOptionsApi } from '../utils/api.js'
import {
  STORAGE_KEYS,
  getJwtToken,
  setTurnstileToken,
  getTurnstileVerified,
  clearTurnstileCache,
  registerHttpHandlers,
  redirectToAdmin
} from '../utils/http.js'

const state = reactive({
  initialized: false,
  loading: false,
  error: '',
  config: null,
  configsByBase: [],
  // active visual style: 'meow' | 'premium'
  style: 'meow',
  // user manually picked style
  userPickedStyle: false,
  // dashboard layout mode: 'card' | 'compact' | 'table'
  viewMode: 'card',
  // speed display unit: 'bytes' | 'bits'
  speedUnit: 'bytes',
  // language: 'zh' | 'en'
  lang: 'zh',
  // global Turnstile gate status
  turnstileRequired: false,
  turnstileSiteKey: '',
  turnstileVerified: false,
  // saving theme_options state
  savingOptions: false,
  saveNotice: ''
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

function resolveInitialStyle(config) {
  const saved = readStorage(STORAGE_KEYS.STYLE_PREF, '')
  if (saved === 'meow' || saved === 'premium') {
    state.userPickedStyle = true
    return saved
  }
  const optsStyle = config?.theme_options?.style
  if (optsStyle === 'meow' || optsStyle === 'premium') {
    return optsStyle
  }
  const preferred = String(config?.preferred_theme || 'auto').toLowerCase()
  if (preferred === 'dark') return 'premium'
  if (preferred === 'light') return 'meow'
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'premium'
  }
  return 'meow'
}

function applyDocumentTheme(style) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.classList.remove('theme-meow', 'theme-premium', 'dark')
  if (style === 'premium') {
    root.classList.add('theme-premium', 'dark')
  } else {
    root.classList.add('theme-meow')
  }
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

      // If cached Turnstile credential expired (403), retry once cleanly without Turnstile header
      if (hasCachedVerified && results.some((r) => r.status === 403)) {
        clearTurnstileCache()
        results = await fetchConfigs({ includeTurnstile: false })
      }

      const okResults = results.filter((r) => r.ok && r.data)
      if (okResults.length === 0) {
        const firstErr = results[0]?.error || 'Failed to load /api/config'
        state.error = firstErr
        state.loading = false
        initPromise = null
        return null
      }

      const primary = okResults[0].data
      state.configsByBase = results
      state.config = primary

      // Site title
      if (primary.site_title && typeof document !== 'undefined') {
        document.title = primary.site_title
      }

      // Language, style, view mode, speed unit
      state.lang = resolveInitialLang(primary.default_language)
      state.style = resolveInitialStyle(primary)
      applyDocumentTheme(state.style)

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

      // Global Turnstile check (only when turnstile_enabled === true)
      const globalTurnstile = primary.turnstile_enabled === true || primary.turnstile_enabled === 'true'
      state.turnstileSiteKey = String(primary.turnstile_site_key || '').trim()
      if (globalTurnstile && state.turnstileSiteKey) {
        state.turnstileVerified = primary.verified === true && Boolean(getTurnstileVerified())
        state.turnstileRequired = !state.turnstileVerified
      } else {
        state.turnstileRequired = false
        state.turnstileVerified = true
      }

      // Private site check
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

  function setStyle(nextStyle) {
    if (nextStyle !== 'meow' && nextStyle !== 'premium') return
    state.style = nextStyle
    state.userPickedStyle = true
    writeStorage(STORAGE_KEYS.STYLE_PREF, nextStyle)
    applyDocumentTheme(nextStyle)
  }

  function toggleStyle() {
    setStyle(state.style === 'meow' ? 'premium' : 'meow')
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

  async function saveAsSiteDefault() {
    if (!isLoggedIn.value || state.savingOptions) return
    state.savingOptions = true
    state.saveNotice = ''
    try {
      const payload = {
        ...(state.config?.theme_options && typeof state.config.theme_options === 'object' ? state.config.theme_options : {}),
        style: state.style,
        viewMode: state.viewMode,
        speedUnit: state.speedUnit
      }
      const res = await saveThemeOptionsApi(payload, {
        includeTurnstile: Boolean(state.config?.turnstile_enabled)
      })
      if (res.ok && res.data?.theme_options) {
        state.config = { ...state.config, theme_options: res.data.theme_options }
        state.saveNotice = state.lang === 'en' ? 'Saved as site default' : '已保存为全站默认外观'
        setTimeout(() => { state.saveNotice = '' }, 2600)
      } else {
        state.saveNotice = res.error || 'Save failed'
      }
    } catch (e) {
      state.saveNotice = e?.message || 'Save failed'
    } finally {
      state.savingOptions = false
    }
  }

  return {
    state,
    isEn,
    isLoggedIn,
    initSiteConfig,
    verifyGlobalTurnstile,
    setStyle,
    toggleStyle,
    setViewMode,
    toggleSpeedUnit,
    toggleLang,
    saveAsSiteDefault
  }
}
