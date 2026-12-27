<script setup lang="ts">
import { onWindowNotice } from '../../frame/window-notices'
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import type { WindowNotice } from '../../../../shared/contract/app'
import { api } from '../../app/api'
import { useStartMessages } from '../../composables/use-start-i18n'
import { useStartActions } from '../../composables/use-start-actions'
import { useStartCards } from '../../composables/use-start-cards'
import { useStartEnvironments } from '../../composables/use-start-environments'
import { useStartFocus } from '../../composables/use-start-focus'
import { useStartOverviews } from '../../composables/use-start-overviews'
import { shortcutsFor } from '../../menus/shortcuts'
import {
  ariaShortcut,
  needYouCount,
  noEnvironments as listIsEmpty,
  overviewFailed as numbersMissing
} from '../../start/start-page'
import { useEnvironmentStore } from '../../stores/environment'
import { useSandboxStore } from '../../stores/sandbox'
import { useStartReportStore } from '../../stores/start-report'
import { useStartupStore } from '../../stores/startup'
import AppIcon from '../ui/AppIcon.vue'
import BrandLogo from '../frame/BrandLogo.vue'
import ErrorDetails from '../ui/ErrorDetails.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import StartupChecklist from '../frame/StartupChecklist.vue'
import { loadPlan, type LoadRow } from '../../composables/use-load-plan'
import RecentCard from './RecentCard.vue'
import StartNotices from './StartNotices.vue'

/** Lädt erst mit der ersten Rückfrage. */
const SandboxRemoveDialog = defineAsyncComponent(() => import('./SandboxRemoveDialog.vue'))

defineProps<{ initialSteps?: LoadRow[] }>()
const recent = loadPlan(['recent'])

/** Die Zahlen der Karten; eine spätere Anfrage oder Meldung kann schneller gewesen sein. */
const {
  overviews,
  unavailable: overviewUnavailable,
  load: loadOverviews,
  receive: receiveOverviews
} = useStartOverviews(() => api.sessions.overviews())
const {
  environments,
  failure,
  follow: followEnvironments,
  retry: retryList,
  dispose: stopEnvironments
} = useStartEnvironments({
  subscribe: (listener) => api.environments.onRecentChanged(listener),
  request: () => {
    recent.begin('recent')
    return api.environments.recent()
  },
  usable: () => useStartReportStore().markUsable(),
  loadOverviews: () => loadOverviews(),
  changed: () => void focusAfterForget(takeFocusAfterForget())
})
watch([environments, failure], ([list, error]) => {
  if (recent.current.value?.state === 'running' && (list || error)) recent.end('recent', error ? 'failed' : 'done')
})
const unsubscribe: (() => void)[] = []
const t = useStartMessages()
const shortcut = shortcutsFor(api.host)
/** Eine Meldung des Hauptprozesses für dieses Fenster, etwa ein Ordner, der sich nicht öffnen ließ (U8). */
const notice = ref<WindowNotice>()
const list = useTemplateRef<HTMLUListElement>('list')
const createButton = useTemplateRef<HTMLButtonElement>('createButton')
const notices = useTemplateRef<InstanceType<typeof StartNotices>>('notices')
const { focusAfterForget, focusEntry, rememberEntry, refocus, moveFocus } = useStartFocus({
  list,
  createButton,
  undoButton: () => notices.value?.undoButton
})
/** Öffnen, Entfernen und Rückgängig; scheitert etwas, steht ein Hinweis über der Liste, die Karten bleiben. */
const {
  actionFailure,
  opening,
  choosing,
  creatingSandbox,
  busy,
  forgotten,
  chooseEnvironment,
  createSandbox,
  openRecent,
  forget,
  undoForget,
  takeFocusAfterForget,
  dispose
} = useStartActions({
  choose: () => api.environments.choose(),
  createSandbox: () => useSandboxStore().create(),
  open: (path) => api.environments.open(path),
  forget: (path) => useEnvironmentStore().forget(path),
  restore: (path) => useEnvironmentStore().restore({ path }),
  setTimer: (run, ms) => {
    const id = setTimeout(run, ms)
    return () => clearTimeout(id)
  },
  listHasFocus: () => list.value?.contains(document.activeElement) ?? false
})
/** Jede Umgebung mit ihren Zahlen, verwaiste Sandboxes zuerst; `asked` fragt gerade vor dem Löschen. */
const { cards, foreign, working, asked, doing, doingNow, ask, cancel, keep, remove } = useStartCards({
  environments,
  overviews,
  failure: actionFailure,
  focusEntry,
  refocus
})
/** Wie viele Ordner eine Session haben, die dich braucht: Das steht zuerst da. */
const needYou = computed(() => needYouCount(cards.value))
/** Die Liste ist geladen und leer. */
const noEnvironments = computed(() => listIsEmpty(cards.value))
/** Die Zahlen fehlen, obwohl es Karten gibt, die sie zeigen würden. */
const overviewFailed = computed(() => numbersMissing(overviewUnavailable.value, cards.value))

onMounted(() => {
  unsubscribe.push(
    api.sessions.onOverviewsChanged(receiveOverviews),
    onWindowNotice((shown) => (notice.value = shown))
  )
  // Die Zahlen der Karten kommen nach der Liste; bis dahin nennt sie der Statusbereich (app-rahmen/32).
  void useStartupStore().track('overviews', loadOverviews())
  followEnvironments()
})
onUnmounted(() => {
  stopEnvironments()
  unsubscribe.forEach((stop) => stop())
  dispose()
})

function closeNotice(): void {
  notice.value = undefined
  void refocus()
}

function closeFailure(): void {
  actionFailure.value = undefined
  void refocus()
}
</script>

<template>
  <main class="start">
    <header>
      <BrandLogo class="logo" />
      <h1 class="page-title">{{ t.start.title }}</h1>
      <span class="buttons">
        <button
          ref="createButton"
          type="button"
          class="button"
          :disabled="creatingSandbox"
          :aria-busy="creatingSandbox || undefined"
          @click="createSandbox()"
        >
          <span class="open-icon" :class="{ spinner: creatingSandbox }" aria-hidden="true">
            <AppIcon name="spark" />
          </span>
          {{ t.sandbox.create }}
        </button>
        <button
          type="button"
          class="button primary open"
          :title="shortcut.titled(t.start.openFolder, 'open-folder')"
          :aria-keyshortcuts="ariaShortcut(shortcut.command('open-folder'))"
          :disabled="choosing"
          :aria-busy="choosing || undefined"
          @click="chooseEnvironment()"
        >
          <!-- Solange der Ordner aufgeht, dreht sich der Kreis an der Stelle des Plus. -->
          <span class="open-icon" :class="{ spinner: choosing }" aria-hidden="true"><AppIcon name="plus" /></span>
          {{ t.start.openFolder }}
        </button>
      </span>
      <!-- Zwei Sätze für den ersten Start: was Minimap tut und der nächste Schritt (L8, U4). -->
      <p class="intro">{{ t.start.intro }}</p>
    </header>

    <!-- Hinweise stehen über der Liste, nicht darunter: Bei vielen Ordnern blieben sie sonst unsichtbar. -->
    <StartNotices
      ref="notices"
      :notice="notice"
      :action-failure="actionFailure"
      :forgotten="forgotten"
      :overview-failed="overviewFailed"
      :busy="busy"
      :creating-sandbox="creatingSandbox"
      @close-notice="closeNotice"
      @close-failure="closeFailure"
      @undo="undoForget"
      @retry="loadOverviews()"
    />

    <!-- Immer da, außerhalb der Karten: In einem Knopf und frisch eingefügt läse ihn nicht jeder Vorleser vor. -->
    <p class="visually-hidden" role="status">{{ doingNow }}</p>

    <div class="section-head">
      <h2 id="recent-heading">{{ t.start.recent }}</h2>
      <!-- Was dich braucht, zuerst: das Wort mit der Farbe, nie die Farbe allein. -->
      <p v-if="needYou" class="need-you status-needs-you">
        <span class="status-dot" aria-hidden="true"></span>
        <span class="status-word">{{ t.start.needYou(needYou) }}</span>
      </p>
    </div>

    <div v-if="failure" class="state error" role="alert">
      <p>{{ t.start.listFailed(failure.text) }}</p>
      <ErrorDetails :error="failure" />
      <button type="button" class="button" @click="retryList">{{ t.start.retry }}</button>
    </div>
    <div v-else-if="noEnvironments" class="state empty">
      <p class="empty-title">{{ t.start.noEnvironments }}</p>
      <p>{{ t.start.emptyHint(shortcut.command('open-folder')) }}</p>
    </div>
    <StartupChecklist
      v-else-if="!environments && initialSteps"
      inline
      :label="t.start.loadingEnvironments"
      :rows="[...initialSteps, ...recent.rows.value]"
    />
    <LoadingNotice v-else-if="!environments" :label="t.start.loadingEnvironments" />
    <ul v-else ref="list" class="cards" aria-labelledby="recent-heading" @keydown="moveFocus" @focusin="rememberEntry">
      <RecentCard
        v-for="(card, index) in cards"
        :key="card.environment.path"
        :environment="card.environment"
        :overview="card.overview"
        :changes="card.changes"
        :opening="opening"
        :orphan="card.orphan"
        :foreign="foreign.has(card.environment.path)"
        :working="working"
        :doing="doing(card.environment.path)"
        @open="openRecent(card.environment.path)"
        @forget="forget(card.environment, index)"
        @keep="keep(card.environment.path)"
        @remove="ask(card)"
      />
    </ul>
    <SandboxRemoveDialog
      v-if="asked"
      :name="asked.name"
      :changes="asked.changes"
      :work="asked.work"
      @cancel="cancel()"
      @remove="remove(asked.path)"
    />
  </main>
</template>

<style scoped>
.start {
  width: min(660px, calc(100% - 36px));
  margin: clamp(24px, 8vh, 85px) auto;
}

/* Kopf: Zeichen, Titel und die beiden Knöpfe in einer Zeile, auf die Mitte des
   Titels ausgerichtet. Satz, Überschrift und Karten darunter teilen die linke
   Kante mit dem Zeichen. */
header {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas:
    'logo title action'
    'intro intro intro';
  align-items: center;
  column-gap: 14px;
  row-gap: 12px;
}

.logo {
  grid-area: logo;
  width: 40px;
  height: 40px;
}

h1 {
  grid-area: title;
}

.buttons {
  display: inline-flex;
  flex-wrap: wrap;
  grid-area: action;
  gap: 8px;
}

/* Der Kreis selbst: `.spinner` in styles/utilities.css. */
.open-icon {
  display: inline-grid;
  flex: none;
  place-items: center;
}

.open-icon.spinner > * {
  display: none;
}

.intro {
  grid-area: intro;
  margin: 0;
  color: var(--muted);
  line-height: 1.5;
}

/* Schmal: die Knöpfe unter den Satz. */
@media (max-width: 560px) {
  header {
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-areas:
      'logo title'
      'intro intro'
      'action action';
  }

  .buttons {
    justify-self: start;
  }
}

.section-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 16px;
  margin: 28px 0 10px;
}

h2 {
  margin: 0;
  font-size: var(--text-base);
}

.need-you {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin: 0;
  font-size: var(--text-s);
}

/* Leer, Fehler: ein ruhiger Kasten statt einer losen Zeile. */
.state {
  display: grid;
  justify-items: start;
  gap: 8px;
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  color: var(--muted);
  overflow-wrap: anywhere;
}

.state p {
  margin: 0;
  line-height: 1.5;
}

.state.error {
  border: 1px solid var(--red-line);
  background: var(--red-bg);
  color: var(--text);
}

.empty-title {
  color: var(--text);
  font-weight: 600;
}

.cards {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* Die Karte nimmt die ganze Breite, bündig mit Kopf und Überschrift. ✕ liegt
   als eigener Knopf über ihrem rechten Rand, links vom Pfeil: Öffnen und
   Entfernen bleiben zwei Knöpfe. */
.cards li {
  position: relative;
  display: grid;
}
</style>
