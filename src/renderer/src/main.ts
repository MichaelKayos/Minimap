import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import { api } from './app/api'
import { followLanguage } from './composables/use-follow-language'
import { reportError, reportUncaught, sendErrorsTo } from './errors/report-error'
import { loadTerminalFont } from './composables/use-terminal-font'
import { terminalDrawingFor } from './terminal/terminal-look'
import './styles.css'
import './sessions/status.css'
import { keepDotPulsesInStep } from './sessions/pulse-sync'

followLanguage(api)
keepDotPulsesInStep(document)
// Gleich beim Start: Die Schrittliste zeigt sich erst mit der Schrift der Terminals (T12).
void loadTerminalFont(terminalDrawingFor(api.host).font)
// Fehler der Oberfläche gehen ins Protokoll des Hauptprozesses (A15).
sendErrorsTo((report) => api.app.reportError(report))
reportUncaught(window)
// Ein Abonnent, der wirft, wirft im Preload-Skript; ausdrücklich hierher, statt dort neu geworfen.
api.onListenerError((error) => reportError('Abonnent eines Ereignisses', error))
const app = createApp(App)
app.config.errorHandler = (error, _instance, info) => reportError(`Vue: ${info}`, error)
// Das erste Bild misst `App.vue` gleich nach dem Einhängen (`minimap.start.first-paint`, performance/03).
app.use(createPinia()).mount('#app')
