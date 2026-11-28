<template>
  <header class="topbar">
    <div class="topbar-inner">
      <div class="topbar-left">
        <router-link to="/" class="brand-link">
          <span class="brand-dot" :class="dotClass"></span>
          <h1 class="brand-title">{{ siteTitle }}</h1>
        </router-link>
        <span v-if="state.style === 'premium'" class="premium-pill">
          <span class="pulse-dot" :class="dotClass"></span>
          {{ wsLabel }}
        </span>
        <span v-else class="meow-live-pill" :class="{ live: wsConnected }">
          <span class="meow-dot"></span>
          {{ wsLabel }}
        </span>
      </div>

      <nav class="topbar-right" aria-label="Controls">
        <!-- View mode switcher on dashboard -->
        <div v-if="showViewControls" class="seg-group" role="group" :aria-label="isEn ? 'View mode' : '视图模式'">
          <button
            type="button"
            class="seg-btn"
            :class="{ active: state.viewMode === 'card' }"
            :title="isEn ? 'Card View' : '卡片视图'"
            @click="setViewMode('card')"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
            <span class="seg-label">{{ isEn ? 'Cards' : '卡片' }}</span>
          </button>
          <button
            type="button"
            class="seg-btn"
            :class="{ active: state.viewMode === 'compact' }"
            :title="isEn ? 'Compact View' : '紧凑视图'"
            @click="setViewMode('compact')"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="4" width="18" height="4" rx="1" />
              <rect x="3" y="10" width="18" height="4" rx="1" />
              <rect x="3" y="16" width="18" height="4" rx="1" />
            </svg>
            <span class="seg-label">{{ isEn ? 'Compact' : '紧凑' }}</span>
          </button>
          <button
            type="button"
            class="seg-btn"
            :class="{ active: state.viewMode === 'table' }"
            :title="isEn ? 'Table View' : '表格视图'"
            @click="setViewMode('table')"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
            <span class="seg-label">{{ isEn ? 'Table' : '表格' }}</span>
          </button>
        </div>

        <!-- Theme Style Switcher: Meow Light <-> Premium Black-Gold -->
        <div class="style-switcher" role="group" :aria-label="isEn ? 'Theme Style' : '主题风格'">
          <button
            type="button"
            class="style-btn"
            :class="{ active: state.style === 'meow' }"
            @click="setStyle('meow')"
          >
            <i class="swatch swatch-meow"></i>
            <span>Meow</span>
          </button>
          <button
            type="button"
            class="style-btn"
            :class="{ active: state.style === 'premium' }"
            @click="setStyle('premium')"
          >
            <i class="swatch swatch-premium"></i>
            <span>{{ isEn ? 'Gold' : '黑金' }}</span>
          </button>
        </div>

        <!-- Speed unit toggle -->
        <button
          type="button"
          class="icon-btn unit-btn"
          :title="isEn ? 'Toggle Speed Unit (B/s / bps)' : '切换网速单位 (B/s / bps)'"
          @click="toggleSpeedUnit"
        >
          {{ state.speedUnit === 'bits' ? 'bps' : 'B/s' }}
        </button>

        <!-- Language toggle -->
        <button
          type="button"
          class="icon-btn lang-btn"
          :title="isEn ? 'Switch to Chinese' : '切换为英文'"
          @click="toggleLang"
        >
          {{ isEn ? '中' : 'EN' }}
        </button>

        <!-- Save site default theme_options (logged-in admin only) -->
        <button
          v-if="isLoggedIn"
          type="button"
          class="icon-btn save-btn"
          :disabled="state.savingOptions"
          :title="isEn ? 'Save current style as site default' : '将当前外观设为全站默认'"
          @click="saveAsSiteDefault"
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
            <polyline points="17 21 17 13 7 13 7 21" />
            <polyline points="7 3 7 8 15 8" />
          </svg>
        </button>

        <!-- Admin entry strictly pointing to /admin#/admin -->
        <a
          href="/admin#/admin"
          class="icon-btn admin-link"
          :title="isEn ? 'Admin Console' : '管理后台'"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </a>
      </nav>
    </div>

    <div v-if="state.saveNotice" class="toast-notice">{{ state.saveNotice }}</div>
  </header>
</template>

<script setup>
import { computed } from 'vue'
import { useSiteStore } from '../composables/useSiteStore'

const props = defineProps({
  wsConnected: { type: Boolean, default: false },
  wsState: { type: String, default: 'idle' },
  showViewControls: { type: Boolean, default: true }
})

const {
  state,
  isEn,
  isLoggedIn,
  setStyle,
  setViewMode,
  toggleSpeedUnit,
  toggleLang,
  saveAsSiteDefault
} = useSiteStore()

const siteTitle = computed(() => state.config?.site_title || 'Server Monitor')

const dotClass = computed(() => {
  if (props.wsConnected) return 'ok'
  if (props.wsState === 'connecting' || props.wsState === 'reconnecting') return 'warn'
  return 'idle'
})

const wsLabel = computed(() => {
  if (props.wsConnected) return isEn.value ? 'Live' : '实时更新'
  if (props.wsState === 'reconnecting' || props.wsState === 'connecting') return isEn.value ? 'Syncing' : '连接中'
  if (props.wsState === 'timeout') return isEn.value ? 'Paused' : '已暂停'
  return isEn.value ? 'Standby' : '待机'
})
</script>
