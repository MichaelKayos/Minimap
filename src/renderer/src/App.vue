<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, shallowRef } from 'vue'
import type { QuitChoice, QuitQuestion } from '../../shared/contract/app'
import BackgroundStatus from './components/sessions/BackgroundStatus.vue'
import ClaudeTroubleshootDialog from './components/dialogs/ClaudeTroubleshootDialog.vue'
import LoadingNotice from './components/ui/LoadingNotice.vue'
import QuitQuestionDialog from './components/dialogs/QuitQuestionDialog.vue'
import StartPage from './components/start/StartPage.vue'
import TitleBar from './components/frame/TitleBar.vue'
import { liveText } from './composables/use-announcer'
import { followOnce, useFollowers } from './composables/use-followers'
import { appView } from './frame/app-view'
import { useMessages } from './composables/use-i18n'
import { api } from './app/api'
import { measureStartup } from './util/performance'
import { useEnvironmentStore } from './stores/environment'
import { useStartReportStore } from './stores/start-report'
import { useSettingsStore } from './stores/settings'
import { useStartupStore } from './stores/startup'
import { receiveNotice } from './frame/window-notices'

// Nur die Umgebung lädt nach (technik/180): Sie bringt xterm.js mit, rund 1 MB. Die Startseite bleibt im Einstieg,
// ein eigener Teil kostete beim Start rund 70 ms (technik/180, Nachmessung, Paket 6.18).
const EnvironmentView = defineAsyncComponent(() => import('./components/frame/EnvironmentView.vue'))

// `null`: Dieses Fenster zeigt die Startseite. `undefined`: noch nicht bekannt.
const environments = useEnvironmentStore()
const environment = computed(() => environments.environment)
const t = useMessages()
const view = computed(() => appView(environment.value))
// Claude Code wird im Hintergrund geprüft; keine Ansicht wartet darauf (app-rahmen/32).
const startup = useStartupStore()
// Die Rückfrage beim Beenden kann jedes Fenster treffen, auch die Startseite (app-rahmen/27).
const quitQuestion = shallowRef<QuitQuestion>()
// Die Stores und Zuhörer, die dem Hauptprozess für das ganze Fenster folgen (technik/179).
// Immer zuhören: Hinweise warten, bis eine Ansicht sie zeigt (Nachlauf 02).
useFollowers([
  startup,
  useSettingsStore(),
  {
    follow: followOnce(() => [
      api.app.onNotice(receiveNotice),
      api.app.onQuitQuestion((question) => (quitQuestion.value = question))
    ])
  }
])
function answerQuit(requestId: number, choice: QuitChoice): void {
  if (quitQuestion.value?.requestId === requestId) quitQuestion.value = undefined
  api.app.answerQuit({ requestId, choice })
}

// Das erste Bild nach dem Einhängen: User Timing für Traces und der Zeitpunkt für die Zeile `start` (technik/151).
const startReport = useStartReportStore()
onMounted(async () => {
  measureStartup('minimap.start.first-paint', () => startReport.markFirstPaint())
  await environments.load()
})
</script>

<template>
  <!-- Die Titelzeile über jeder Ansicht (app-rahmen/28); darunter rollt nur die Ansicht. -->
  <!-- `data-claude`: der Stand der Prüfung, für die E2E (app-rahmen/32). -->
  <div class="app-frame" :data-claude="startup.claude?.state">
    <TitleBar :environment="view === 'environment' && environment ? environment : undefined" />
    <div class="app-view" :class="view === 'environment' ? 'fixed' : 'lined'">
      <LoadingNotice v-if="view === 'loading'" class="checking" :label="t.environment.app.opening" />
      <EnvironmentView v-else-if="view === 'environment' && environment" :environment="environment" />
      <StartPage v-else />
    </div>
  </div>
  <BackgroundStatus />
  <ClaudeTroubleshootDialog
    v-if="startup.troubleshooting && startup.problem"
    :problem="startup.problem"
    :checking="startup.checking"
    @retry="startup.recheck()"
    @close="startup.closeTroubleshooting()"
  />
  <QuitQuestionDialog v-if="quitQuestion" :key="quitQuestion.requestId" :question="quitQuestion" @answer="answerQuit" />
  <!-- Der eine Live-Bereich des Fensters: Schritte, Abschluss und Fehler (T17). -->
  <p id="live-region" class="visually-hidden" role="status">{{ liveText }}</p>
</template>
