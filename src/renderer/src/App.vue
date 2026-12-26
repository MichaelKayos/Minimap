<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, shallowRef } from 'vue'
import type { QuitChoice, QuitQuestion } from '../../shared/contract/app'
import type { QuitSandboxAnswer } from '../../shared/sandbox/quitting'
import BackgroundStatus from './components/sessions/BackgroundStatus.vue'
import StartupChecklist from './components/frame/StartupChecklist.vue'
import { useProjectStartStore } from './stores/project-start'
import { useWindowStart } from './composables/use-window-start'
import EnvironmentLoading from './components/frame/EnvironmentLoading.vue'
import QuitDialogs from './components/dialogs/QuitDialogs.vue'
import StartPage from './components/start/StartPage.vue'
import TitleBarShell from './components/frame/TitleBarShell.vue'
import { liveText } from './composables/use-announcer'
import { followOnce, useFollowers } from './composables/use-followers'
import { useSandboxMoving } from './composables/use-sandbox-moving'
import { appView } from './frame/app-view'
import { useStartMessages } from './composables/use-start-i18n'
import { api } from './app/api'
import { measureStartup } from './util/performance'
import { useEnvironmentStore } from './stores/environment'
import { useDialogsStore } from './stores/dialogs'
import { useKeys } from './composables/use-keys'
import { useOverlaysStore } from './stores/overlays'
import { useStartReportStore } from './stores/start-report'
import { useAccountsStore } from './stores/accounts'
import { useSettingsStore } from './stores/settings'
import { useStartupStore } from './stores/startup'
import { useWhiteboardStore } from './stores/whiteboard'
import { receiveNotice } from './frame/window-notices'
import { followCommands } from './menus/window-commands'
import { questionMarkOpens } from './util/typing-target'

// Die Umgebung lädt nach (performance/04): Sie bringt xterm.js mit, rund 1 MB. Die Startseite bleibt im Einstieg,
// ein eigener Teil kostete beim Start rund 70 ms (performance/04, Nachmessung, Paket 6.18).
const GitRequirement = defineAsyncComponent(() => import('./components/setup/GitRequirement.vue'))
// Menü und Suche sind sofort da, der Projektteil mit Layout und Verlauf erst in einer Umgebung.
const TitleBar = defineAsyncComponent({
  loader: () => import('./components/frame/TitleBar.vue'),
  loadingComponent: TitleBarShell,
  delay: 0
})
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
// Das Whiteboard ebenso (app-whiteboards/02).
const WhiteboardHost = defineAsyncComponent({
  loader: () => import('./components/whiteboard/WhiteboardHost.vue'),
  // Ohne die Fläche käme niemand mehr aus der gesperrten App heraus.
  onError(_error, _retry, fail) {
    whiteboard.close()
    fail()
  }
})
const ClaudeTroubleshootDialog = defineAsyncComponent(() => import('./components/dialogs/ClaudeTroubleshootDialog.vue'))

// `null`: Dieses Fenster zeigt die Startseite. `undefined`: noch nicht bekannt.
const environments = useEnvironmentStore()
const environment = computed(() => environments.environment)
const t = useStartMessages()
const view = computed(() => appView(environment.value))
// Claude Code wird im Hintergrund geprüft; keine Ansicht wartet darauf (app-rahmen/32).
const startup = useStartupStore()
// Die Rückfrage beim Beenden kann jedes Fenster treffen, auch die Startseite (app-rahmen/27).
const quitQuestion = shallowRef<QuitQuestion>()
const moving = useSandboxMoving()
const dialogs = useDialogsStore()
const whiteboard = useWhiteboardStore()
const overlays = useOverlaysStore()
// Das Whiteboard liegt im Stapel. Ein Dialog darüber steht oft in der App; er sperrt selbst, was unter ihm liegt.
const locked = computed(() => whiteboard.blocking && overlays.stack.filter(({ kind }) => kind === 'dialog').length < 2)
// Die Stores und Zuhörer, die dem Hauptprozess für das ganze Fenster folgen (architecture/100).
// Immer zuhören: Hinweise warten, bis eine Ansicht sie zeigt (Nachlauf 02).
useFollowers([
  startup,
  useSettingsStore(),
  // Die Kontonamen an Sessions, Filter, Kontingent und Einstellungen (mehrere-konten/14).
  useAccountsStore(),
  moving,
  {
    follow: followOnce(() => [
      api.app.onNotice(receiveNotice),
      api.app.onQuitQuestion((question) => (quitQuestion.value = question)),
      // Cmd+/ bzw. F1 und „Hilfe → Tastenkürzel“ schalten die Übersicht um, auch auf der Startseite (hotkeys-anzeigen/04).
      followCommands({
        'key-overview': () => void dialogs.toggleKeyOverview(),
        // Mod+W ohne Tabs (Startseite, Laden): das Fenster wie sein ✕; in einer Umgebung nimmt es `useGoCommands` (app-rahmen/98).
        'go-closeTab': () => void (view.value !== 'environment' && api.app.runCommand('window-close'))
      })
    ])
  }
])
function answerQuit(requestId: number, choice: QuitChoice, sandboxes?: QuitSandboxAnswer[]): void {
  if (quitQuestion.value?.requestId === requestId) quitQuestion.value = undefined
  api.app.answerQuit({ requestId, choice, ...(sandboxes && { sandboxes }) })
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
    <TitleBar v-if="view === 'environment' && environment" :environment="environment" />
    <TitleBarShell v-else :remote="view === 'start'" />
    <GitRequirement
      v-if="view !== 'loading'"
      :key="environment?.path ?? 'start'"
      :project="!!environment"
      :inert="locked"
    />
    <!-- `lined`: die eine Linie unter der Titelzeile, in jeder Ansicht über die ganze Breite (app-rahmen/67). -->
    <div class="app-view lined" :class="{ fixed: view === 'environment' }" :inert="locked">
      <StartupChecklist v-if="view === 'loading'" :label="t.environment.app.opening" :rows="rows" :retry="retry" />
      <EnvironmentView v-else-if="view === 'environment' && environment" :environment="environment" />
      <StartPage v-else :initial-steps="rows" />
    </div>
  </div>
  <BackgroundStatus :inert="locked" />
  <!-- Nach der App im Dokument: Beim Schließen ist sie schon wieder bedienbar, wenn der Fokus zurückkehrt. -->
  <WhiteboardHost v-if="whiteboard.shown" />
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
    :window-kind="view === 'environment' ? 'environment' : 'start'"
    @close="dialogs.close('key-overview')"
  />
  <QuitDialogs
    :question="quitQuestion"
    :moving="moving.names.value"
    @shown="(requestId) => api.app.quitQuestionShown({ requestId })"
    @answer="answerQuit"
  />
  <!-- Der eine Live-Bereich des Fensters: Schritte, Abschluss und Fehler (T17). -->
  <p id="live-region" class="visually-hidden" role="status">{{ liveText }}</p>
</template>
