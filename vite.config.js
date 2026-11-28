import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

function injectStaticEnvPlugin() {
  return {
    name: 'inject-static-env',
    transformIndexHtml(html) {
      const apiBase = (process.env.API_BASE || '').trim()
      const title = (process.env.TITLE || '').trim()
      const bg = (process.env.BACKGROUND_IMAGE || '').trim()
      let out = html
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
  plugins: [vue(), injectStaticEnvPlugin()],
  build: {
    outDir: 'dist',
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
