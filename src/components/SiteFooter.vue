<template>
  <footer class="site-footer">
    <div class="footer-inner">
      <a
        href="https://github.com/huilang-me/CF-Server-Monitor/"
        target="_blank"
        rel="noopener noreferrer"
        class="powered-link"
        :title="versionTitle"
      >
        Powered by CF-Server-Monitor
      </a>
      <span class="footer-sep">·</span>
      <span class="footer-theme-label">
        {{ state.style === 'premium' ? 'Premium · 黑金' : 'Meow · 浅色' }}
      </span>
    </div>
  </footer>
</template>

<script setup>
import { computed } from 'vue'
import { useSiteStore } from '../composables/useSiteStore'

const { state } = useSiteStore()

const versionTitle = computed(() => {
  const v = state.config?.version
  return v ? `CF-Server-Monitor ${v}` : 'CF-Server-Monitor'
})
</script>
