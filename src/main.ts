import { createApp } from 'vue'
import App from './App.vue'
import { useMasterTicker } from './composables/useMasterTicker'
import 'lenis/dist/lenis.css'
import './styles/tokens.css'
import './styles/main.css'

createApp(App).mount('#app')
useMasterTicker()
