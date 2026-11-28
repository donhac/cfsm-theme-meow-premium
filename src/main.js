import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './styles/base.css'
import '@theme-css'

const variant = typeof __THEME_VARIANT__ !== 'undefined' ? __THEME_VARIANT__ : 'meow'
const root = document.documentElement
root.classList.remove('theme-meow', 'theme-premium', 'dark')
if (variant === 'premium') {
  root.classList.add('theme-premium', 'dark')
} else {
  root.classList.add('theme-meow')
}

const app = createApp(App)
app.use(router)
app.mount('#app')
