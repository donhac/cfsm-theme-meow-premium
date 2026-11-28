import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const variant = process.env.THEME_VARIANT === 'premium' ? 'premium' : 'meow'

function injectStaticEnvPlugin() {
  return {
    name: 'inject-static-env',
    transformIndexHtml(html) {
      const apiBase = (process.env.API_BASE || '').trim()
      const title = (process.env.TITLE || '').trim()
      const bg = (process.env.BACKGROUND_IMAGE || '').trim()
      let out = html
      // Set root theme class immediately to avoid flash of unstyled background
      const rootClass = variant === 'premium' ? 'theme-premium dark' : 'theme-meow'
      out = out.replace('<html lang="zh-CN">', `<html lang="zh-CN" class="${rootClass}">`)
      if (apiBase) {
        out = out.replace(
          '</head>',
          `  <meta name="apiBase" content="${apiBase.replace(/"/g, '&quot;')}">\n</head>`
        )
      }
      if (title) {
        out = out.replace(/<title>.*?<\/title>/is, `<title>${title.replace(/</g, '&lt;')}</title>`)
      }
      if (bg) {
        out = out.replace(
          '</head>',
          `  <style>body{background-image:url("${bg.replace(/"/g, '\\"')}");background-size:cover;background-attachment:fixed;}</style>\n</head>`
        )
      }
      return out
    }
  }
}

export default defineConfig({
  base: './',
  define: {
    __THEME_VARIANT__: JSON.stringify(variant)
  },
  resolve: {
    alias: {
      '@theme-css': path.resolve(__dirname, `src/styles/${variant}.css`),
      '@theme-dashboard': path.resolve(
        __dirname,
        variant === 'premium'
          ? 'src/components/PremiumDashboard.vue'
          : 'src/components/MeowDashboard.vue'
      )
    }
  },
  plugins: [vue(), injectStaticEnvPlugin()],
  build: {
    outDir: `dist/${variant}`,
    assetsDir: 'assets',
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: undefined
      }
    }
  }
})
