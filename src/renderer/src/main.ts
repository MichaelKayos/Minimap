import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import { api } from './app/api'
import { followLanguage } from './i18n'
import './status.css'

followLanguage(api)
createApp(App).use(createPinia()).mount('#app')
