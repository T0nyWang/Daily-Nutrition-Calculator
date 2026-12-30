import { createApp } from 'vue'

import App from './App.vue'
import { registerElementPlus } from './plugins/elementPlus'
import { router } from './router'
import { pinia, useAuthStore } from './stores'
import './style.css'

const app = createApp(App)

app.use(pinia)
app.use(router)
registerElementPlus(app)

useAuthStore().initializeAuthListener()

app.mount('#app')
