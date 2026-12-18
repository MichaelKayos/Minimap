<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, shallowRef } from 'vue'
import type { QuitChoice, QuitQuestion } from '../../shared/contract/app'
import BackgroundStatus from './components/sessions/BackgroundStatus.vue'
import StartupChecklist from './components/frame/StartupChecklist.vue'
import { useProjectStartStore } from './stores/project-start'
import { useWindowStart } from './composables/use-window-start'
import EnvironmentLoading from './components/frame/EnvironmentLoading.vue'
import StartPage from './components/start/StartPage.vue'
import TitleBar from './components/frame/TitleBar.vue'
import { liveText } from './composables/use-announcer'
import { followOnce, useFollowers } from './composables/use-followers'
import { appView } from './frame/app-view'
import { useMessages } from './composables/use-i18n'
import { api } from './app/api'
import { measureStartup } from './util/performance'
import { useEnvironmentStore } from './stores/environment'
import { useManualStore } from './stores/manual'
import { useDialogsStore } from './stores/dialogs'
import { useKeys } from './composables/use-keys'
import { useStartReportStore } from './stores/start-report'
import { useSettingsStore } from './stores/settings'
import { useStartupStore } from './stores/startup'
import { receiveNotice } from './frame/window-notices'
import { followCommands } from './menus/window-commands'
import { questionMarkOpens } from './util/typing-target'

// Die Umgebung lädt nach (performance/04): Sie bringt xterm.js mit, rund 1 MB. Die Startseite bleibt im Einstieg,
// ein eigener Teil kostete beim Start rund 70 ms (performance/04, Nachmessung, Paket 6.18).
const ManualReader = defineAsyncComponent(() => import('./components/manual/ManualReader.vue'))
const manual = useManualStore()
const GitRequirement = defineAsyncComponent(() => import('./components/setup/GitRequirement.vue'))
const project = useProjectStartStore()
const EnvironmentView = defineAsyncComponent({
  loader: () => {
    project.begin('view')
    return import('./components/frame/EnvironmentView.vue')
  },
  loadingComponent: EnvironmentLoading,
  onError(_error, retry) {
    project.unavailable(retry)
  },
  delay: 0
})
// Die Suche erst beim ersten Öffnen (Budget des Einstiegs).
const AppSearch = defineAsyncComponent(() => import('./components/search/AppSearch.vue'))
// Die Übersicht der Tastenkürzel ebenso (hotkeys-anzeigen/03).
const KeyOverviewDialog = defineAsyncComponent(() => import('./components/dialogs/KeyOverviewDialog.vue'))
const ClaudeTroubleshootDialog = defineAsyncComponent(() => import('./components/dialogs/ClaudeTroubleshootDialog.vue'))
const QuitQuestionDialog = defineAsyncComponent(() => import('./components/dialogs/QuitQuestionDialog.vue'))

// `null`: Dieses Fenster zeigt die Startseite. `undefined`: noch nicht bekannt.
const environments = useEnvironmentStore()
const environment = computed(() => environments.environment)
const t = useMessages()
const view = computed(() => appView(environment.value))
const activeEnvironment = computed(() => (view.value === 'environment' ? (environment.value ?? undefined) : undefined))
const windowKind = computed(() => (view.value === 'environment' ? 'environment' : 'start'))
const startManual = computed(() => view.value === 'start' && manual.visible)
// Claude Code wird im Hintergrund geprüft; keine Ansicht wartet darauf (app-rahmen/32).
const startup = useStartupStore()
// Die Rückfrage beim Beenden kann jedes Fenster treffen, auch die Startseite (app-rahmen/27).
const quitQuestion = shallowRef<QuitQuestion>()
const dialogs = useDialogsStore()
// Die Stores und Zuhörer, die dem Hauptprozess für das ganze Fenster folgen (architecture/100).
// Immer zuhören: Hinweise warten, bis eine Ansicht sie zeigt (Nachlauf 02).
useFollowers([
  startup,
  useSettingsStore(),
  {
    follow: followOnce(() => [
      api.app.onNotice(receiveNotice),
      api.app.onQuitQuestion((question) => (quitQuestion.value = question)),
      // Cmd+/ bzw. F1 und „Hilfe → Tastenkürzel“ schalten die Übersicht um, auch auf der Startseite (hotkeys-anzeigen/04).
      followCommands({ 'key-overview': () => void dialogs.toggleKeyOverview() })
    ])
  }
])
function answerQuit(requestId: number, choice: QuitChoice): void {
  if (quitQuestion.value?.requestId === requestId) quitQuestion.value = undefined
  api.app.answerQuit({ requestId, choice })
}

// Die Suche gibt es in jedem Fenster, auch auf der Startseite (suche/02, Q26). Mod+K im Erfassen:
// vor dem Terminal, auch mit dem Fokus darin (Q20).
useKeys({ 'app-search': () => void dialogs.openAppSearch() }, { capture: true })
// `?` öffnet die Übersicht, nur über keinem Overlay und nicht beim Tippen (Spec „Öffnen“, „Grenzen“).
useKeys({ 'key-overview-question-mark': ({ target }) => questionMarkOpens(target) && dialogs.openKeyOverview() })
const searchTab = computed(() => (dialogs.open?.kind === 'app-search' ? dialogs.open.tab : undefined))

// Das erste Bild nach dem Einhängen: User Timing für Traces und der Zeitpunkt für die Zeile `start` (performance/03).
const startReport = useStartReportStore()
onMounted(() => {
  measureStartup('minimap.start.first-paint', () => startReport.markFirstPaint())
})
const { rows, retry } = useWindowStart()
</script>

<template>
  <!-- Die Titelzeile über jeder Ansicht (app-rahmen/28); darunter rollt nur die Ansicht. -->
  <!-- `data-claude`: der Stand der Prüfung, für die E2E (app-rahmen/32). -->
  <div class="app-frame" :data-claude="startup.claude?.state">
    <TitleBar :environment="activeEnvironment" />
    <GitRequirement v-if="view !== 'loading'" :key="environment?.path ?? 'start'" :project="!!environment" />
    <!-- `lined`: die eine Linie unter der Titelzeile, in jeder Ansicht über die ganze Breite (app-rahmen/67). -->
    <div v-show="!startManual" class="app-view lined" :class="{ fixed: view === 'environment' }">
      <StartupChecklist v-if="view === 'loading'" :label="t.environment.app.opening" :rows="rows" :retry="retry" />
      <EnvironmentView v-else-if="activeEnvironment" :environment="activeEnvironment" />
      <StartPage v-else :initial-steps="rows" />
    </div>
    <div v-if="startManual" class="app-view lined fixed">
      <ManualReader />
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
  <AppSearch v-if="searchTab" :tab="searchTab" @close="dialogs.close('app-search')" />
  <!-- Die Übersicht in jedem Fenster; auf der Startseite nur mit den Kürzeln, die dort gelten (hotkeys-anzeigen/03). -->
  <KeyOverviewDialog
    v-if="dialogs.open?.kind === 'key-overview'"
    :window-kind="windowKind"
    @close="dialogs.close('key-overview')"
  />
  <QuitQuestionDialog v-if="quitQuestion" :key="quitQuestion.requestId" :question="quitQuestion" @answer="answerQuit" />
  <!-- Der eine Live-Bereich des Fensters: Schritte, Abschluss und Fehler (T17). -->
  <p id="live-region" class="visually-hidden" role="status">{{ liveText }}</p>
</template>
