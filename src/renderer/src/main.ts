import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import { api } from './app/api'
import { followLanguage } from './i18n'
import { loadTerminalFont } from './terminal-font'
import { terminalDrawingFor } from './terminal-look'
import './status.css'

followLanguage(api)
// Gleich beim Start: Die Schrittliste zeigt sich erst mit der Schrift der Terminals (T12).
void loadTerminalFont(terminalDrawingFor(api.host).font)
createApp(App).use(createPinia()).mount('#app')
