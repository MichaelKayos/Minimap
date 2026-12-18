<script setup lang="ts">
import { onWindowNotice } from '../../frame/window-notices'
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import type { WindowNotice } from '../../../../shared/contract/app'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useStartActions } from '../../composables/use-start-actions'
import { useStartEnvironments } from '../../composables/use-start-environments'
import { useStartOverviews } from '../../composables/use-start-overviews'
import { focusNextEntry } from '../../menus/roving-focus'
import { shortcutsFor } from '../../menus/shortcuts'
import {
  ariaShortcut,
  indexAfterForget,
  needYouCount,
  noEnvironments as listIsEmpty,
  overviewFailed as numbersMissing,
  startCards
} from '../../start/start-page'
import { useEnvironmentStore } from '../../stores/environment'
import { useStartReportStore } from '../../stores/start-report'
import { useStartupStore } from '../../stores/startup'
import AppIcon from '../ui/AppIcon.vue'
import BrandLogo from '../frame/BrandLogo.vue'
import ErrorDetails from '../ui/ErrorDetails.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import StartupChecklist from '../frame/StartupChecklist.vue'
import { loadPlan, type LoadRow } from '../../composables/use-load-plan'
import { useComposerDraftsStore } from '../../stores/composer-drafts'
import { useStartDraft } from '../../composables/use-start-draft'
import { sessionStatusWord } from '../../sessions/status'
import SessionComposer from './SessionComposer.vue'
import RecentCard from './RecentCard.vue'
import StartNotices from './StartNotices.vue'

defineProps<{ initialSteps?: LoadRow[] }>()
const drafts = useComposerDraftsStore()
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
  changed: () => void restoreFocus()
})
watch([environments, failure], ([list, error]) => {
  if (recent.current.value?.state === 'running' && (list || error)) recent.end('recent', error ? 'failed' : 'done')
})
/** Jede Umgebung mit ihrer Übersicht, soweit es schon eine gibt. */
const cards = computed(() => startCards(environments.value, overviews.value))
function optionLabel({ environment, overview }: NonNullable<typeof cards.value>[number]) {
  const status = environment.missing ? t.value.start.missing : overview?.status && sessionStatusWord(overview.status)
  return [environment.name, environment.path, status].filter(Boolean).join(' · ')
}
/** Wie viele Ordner eine Session haben, die dich braucht: Das steht zuerst da. */
const needYou = computed(() => needYouCount(cards.value))
/** Die Liste ist geladen und leer. */
const noEnvironments = computed(() => listIsEmpty(environments.value))
/** Die Zahlen fehlen, obwohl es Karten gibt, die sie zeigen würden. */
const overviewFailed = computed(() => numbersMissing(overviewUnavailable.value, cards.value))
const unsubscribe: (() => void)[] = []
const t = useMessages()
const shortcut = shortcutsFor(api.host)
/** Eine Meldung des Hauptprozesses für dieses Fenster, etwa ein Ordner, der sich nicht öffnen ließ (U8). */
const notice = ref<WindowNotice>()
const list = useTemplateRef<HTMLUListElement>('list')
const notices = useTemplateRef<InstanceType<typeof StartNotices>>('notices')
/** Öffnen, Entfernen und Rückgängig; scheitert etwas, steht ein Hinweis über der Liste, die Karten bleiben. */
const {
  actionFailure,
  opening,
  choosing,
  busy,
  forgotten,
  chooseEnvironment,
  openRecent,
  forget,
  undoForget,
  takeFocusAfterForget,
  dispose
} = useStartActions({
  choose: () => (drafts.hasOther() ? api.environments.chooseBeside() : api.environments.choose()),
  open: (path) => (drafts.hasOther() ? api.environments.openBeside(path) : api.environments.open(path)),
  forget: (path) => useEnvironmentStore().forget(path),
  restore: (path) => useEnvironmentStore().restore({ path }),
  setTimer: (run, ms) => {
    const id = setTimeout(run, ms)
    return () => clearTimeout(id)
  },
  listHasFocus: () => list.value?.contains(document.activeElement) ?? false
})

const {
  destination,
  project,
  target,
  problem,
  busy: transferring,
  transfer
} = useStartDraft(
  () => environments.value,
  () => busy.value
)
const draftLocked = computed(() => busy.value || transferring.value)
const draftNote = computed(() => (problem.value ? t.value.start[problem.value] : t.value.start.draftHint))
const cardOpening = computed(() => (transferring.value ? '' : opening.value))
const destinations = computed(() => {
  const options = (cards.value ?? []).map((card) => ({
    path: card.environment.path,
    label: optionLabel(card),
    missing: !!card.environment.missing
  }))
  if (destination.value && !project.value)
    options.unshift({
      path: destination.value,
      label: destination.value + ' · ' + t.value.start.missing,
      missing: true
    })
  return options
})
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

/** Die Einträge, die die Pfeiltasten der Reihe nach erreichen: Karten und das Entfernen fehlender Ordner. */
function entries(): HTMLElement[] {
  return Array.from(list.value?.querySelectorAll<HTMLElement>('[data-entry]') ?? [])
}

/** Nach dem Entfernen bleibt die Tastatur in der Liste, beim letzten Eintrag geht sie zu „Rückgängig“. */
async function restoreFocus(): Promise<void> {
  const index = takeFocusAfterForget()
  if (index === undefined) return
  await nextTick()
  const items = entries()
  const target = items[indexAfterForget(index, items.length)] ?? notices.value?.undoButton
  target?.focus()
}

/** Pfeil hoch und runter, Pos1 und Ende gehen durch die Liste; Tab bleibt beim Wechsel zwischen Karte und ✕. */
function moveFocus(event: KeyboardEvent): void {
  focusNextEntry(event, entries(), document.activeElement as HTMLElement)
}
</script>

<template>
  <main class="start">
    <header>
      <BrandLogo class="logo" />
      <h1 class="page-title">{{ t.start.title }}</h1>
      <button
        type="button"
        class="button open"
        :title="shortcut.titled(t.start.openFolder, 'open-folder')"
        :aria-keyshortcuts="ariaShortcut(shortcut.command('open-folder'))"
        :disabled="choosing || transferring"
        :aria-busy="choosing || undefined"
        @click="chooseEnvironment()"
      >
        <!-- Solange der Ordner aufgeht, dreht sich der Kreis an der Stelle des Plus. -->
        <span class="open-icon" :class="{ spinner: choosing }" aria-hidden="true"><AppIcon name="plus" /></span>
        {{ t.start.openFolder }}
      </button>
      <!-- Zwei Sätze für den ersten Start: was Minimap tut und der nächste Schritt (L8, U4). -->
      <p class="intro">{{ t.start.intro }}</p>
    </header>

    <SessionComposer class="draft" :project="target" choose-on-submit :busy="draftLocked" @start="transfer">
      <select class="button" v-model="destination" :aria-label="t.start.draftProject" :disabled="draftLocked">
        <option value="">{{ t.start.chooseProject }}</option>
        <option v-for="option in destinations" :key="option.path" :value="option.path" :disabled="option.missing">
          {{ option.label }}
        </option>
      </select>
    </SessionComposer>
    <p class="draft-note" role="status">{{ draftNote }}</p>

    <!-- Hinweise stehen über der Liste, nicht darunter: Bei vielen Ordnern blieben sie sonst unsichtbar. -->
    <StartNotices
      ref="notices"
      :notice="notice"
      :action-failure="actionFailure"
      :forgotten="forgotten"
      :overview-failed="overviewFailed"
      :busy="busy"
      @close-notice="notice = undefined"
      @close-failure="actionFailure = undefined"
      @undo="undoForget"
      @retry="loadOverviews()"
    />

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
    <ul v-else ref="list" class="cards" aria-labelledby="recent-heading" @keydown="moveFocus">
      <RecentCard
        v-for="({ environment, overview }, index) in cards"
        :key="environment.path"
        :environment="environment"
        :overview="overview"
        :opening="cardOpening"
        @open="openRecent(environment.path)"
        @forget="forget(environment, index)"
      />
    </ul>
  </main>
</template>

<style scoped>
.start {
  width: min(820px, calc(100% - 36px));
  margin: clamp(24px, 5vh, 60px) auto;
}

/* Kopf: Zeichen, Titel und der eine Knopf in einer Zeile, auf die Mitte des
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

.open {
  grid-area: action;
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

/* Schmal: der Knopf unter den Satz. */
@media (max-width: 520px) {
  header {
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-areas:
      'logo title'
      'intro intro'
      'action action';
  }

  .open {
    justify-self: start;
  }
}

.draft {
  margin-top: 24px;
}
.draft select {
  width: min(320px, 100%);
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}
.draft-note {
  margin: 8px 0 0;
  font-size: var(--text-s);
  color: var(--muted);
  line-height: 1.5;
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
