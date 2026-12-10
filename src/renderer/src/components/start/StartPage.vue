<script setup lang="ts">
import { onWindowNotice } from '../../frame/window-notices'
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef } from 'vue'
import type { RecentEnvironment } from '../../../../shared/environment'
import type { WindowNotice } from '../../../../shared/contract/app'
import type { SessionOverviews } from '../../../../shared/session'
import { api } from '../../app/api'
import { followValue } from '../../../../shared/contract/follow-value'
import { latest } from '../../util/latest'
import { readableError, type ReadableError } from '../../errors/readable-error'
import { useMessages } from '../../composables/use-i18n'
import { shortcutsFor } from '../../menus/shortcuts'
import {
  ariaShortcut,
  indexAfterForget,
  needYouCount,
  nextEntryIndex,
  noEnvironments as listIsEmpty,
  overviewFailed as numbersMissing,
  startCards,
  UNDO_MS
} from '../../start/start-page'
import { useEnvironmentStore } from '../../stores/environment'
import { useStartReportStore } from '../../stores/start-report'
import { useStartupStore } from '../../stores/startup'
import AppIcon from '../ui/AppIcon.vue'
import BrandLogo from '../frame/BrandLogo.vue'
import ErrorDetails from '../ui/ErrorDetails.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import RecentCard from './RecentCard.vue'

const environments = ref<RecentEnvironment[]>()
/** Die Liste ließ sich nicht laden: Statt der Karten steht der Fehler da. */
const failure = ref<ReadableError>()
/** Öffnen, Entfernen oder Rückgängig scheiterte: ein Hinweis über der Liste, die Karten bleiben. */
const actionFailure = ref<{ action: 'openFailed' | 'forgetFailed' | 'restoreFailed'; error: ReadableError }>()
const overviews = ref<SessionOverviews>({})
const overviewUnavailable = ref(false)
const opening = ref<string>()
const nextOverviews = latest()
/** Jede Umgebung mit ihrer Übersicht, soweit es schon eine gibt. */
const cards = computed(() => startCards(environments.value, overviews.value))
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
const undoButton = useTemplateRef<HTMLButtonElement>('undoButton')
/** Nach dem Entfernen bekommt der Eintrag an dieser Stelle den Fokus, sobald die neue Liste da ist. */
let focusAfterForget: number | undefined

async function loadOverviews(): Promise<void> {
  const isLatest = nextOverviews()
  try {
    const loaded = await api.sessions.overviews()
    // Eine spätere Anfrage oder Meldung kann schneller gewesen sein.
    if (!isLatest()) return
    overviews.value = loaded
    overviewUnavailable.value = false
  } catch {
    if (!isLatest()) return
    overviewUnavailable.value = true
  }
}

let stopEnvironments: (() => void) | undefined

/** Holt die Liste und folgt ihren Änderungen; ein zweiter Aufruf ersetzt den ersten. */
function followEnvironments(): void {
  stopEnvironments?.()
  stopEnvironments = followValue(
    api.environments.onRecentChanged,
    api.environments.recent,
    (list, fromEvent) => {
      environments.value = list
      failure.value = undefined
      // Bedienbar ist die Startseite, wenn die Liste da und gezeichnet ist (stores/start-report.ts).
      void nextTick(() => useStartReportStore().markUsable())
      if (!fromEvent) return
      // Eine neue Umgebung hat noch keine Zahl.
      void loadOverviews()
      void restoreFocus()
    },
    { onError: (error) => (failure.value = readableError(error)) }
  )
}

/** „Erneut versuchen“ nach einer Liste, die sich nicht laden ließ. */
function retryList(): void {
  failure.value = undefined
  environments.value = undefined
  followEnvironments()
  void loadOverviews()
}

onMounted(() => {
  unsubscribe.push(
    api.sessions.onOverviewsChanged((latest) => {
      nextOverviews()
      overviews.value = latest
      overviewUnavailable.value = false
    }),
    onWindowNotice((shown) => (notice.value = shown))
  )
  // Die Zahlen der Karten kommen nach der Liste; bis dahin nennt sie der Statusbereich (app-rahmen/32).
  void useStartupStore().track('overviews', loadOverviews())
  followEnvironments()
})
onUnmounted(() => {
  stopEnvironments?.()
  unsubscribe.forEach((stop) => stop())
  clearTimeout(forgottenTimer)
})

/** Der Ordnerdialog ist offen oder der gewählte Ordner öffnet sich: `choose` meldet beides erst am Ende. */
const choosing = ref(false)
/** Ein Ordner öffnet sich, aus der Liste oder über den Dialog. */
const busy = computed(() => opening.value !== undefined || choosing.value)

async function chooseEnvironment(): Promise<void> {
  if (busy.value) return
  choosing.value = true
  actionFailure.value = undefined
  try {
    await api.environments.choose()
  } catch (error) {
    actionFailure.value = { action: 'openFailed', error: readableError(error) }
  } finally {
    choosing.value = false
  }
}

/** Der eben entfernte Eintrag, solange „Rückgängig“ geht (U19). */
const forgotten = ref<RecentEnvironment>()
let forgottenTimer: ReturnType<typeof setTimeout> | undefined

/** Die Einträge, die die Pfeiltasten der Reihe nach erreichen: Karten und das Entfernen fehlender Ordner. */
function entries(): HTMLElement[] {
  return Array.from(list.value?.querySelectorAll<HTMLElement>('[data-entry]') ?? [])
}

/** Nach dem Entfernen bleibt die Tastatur in der Liste, beim letzten Eintrag geht sie zu „Rückgängig“. */
async function restoreFocus(): Promise<void> {
  if (focusAfterForget === undefined) return
  const index = focusAfterForget
  focusAfterForget = undefined
  await nextTick()
  const items = entries()
  const target = items[indexAfterForget(index, items.length)] ?? undoButton.value
  target?.focus()
}

/** Nur aus der Liste: Ordner und Sessions bleiben. Die neue Liste kommt als Meldung. */
async function forget(environment: RecentEnvironment, index: number): Promise<void> {
  actionFailure.value = undefined
  // Nur wenn der Fokus in der Liste war, etwa nach Entf oder ✕; ein Klick mit der Maus lässt ihn, wo er ist.
  const hadFocus = list.value?.contains(document.activeElement) ?? false
  try {
    await useEnvironmentStore().forget(environment.path)
    forgotten.value = environment
    clearTimeout(forgottenTimer)
    forgottenTimer = setTimeout(() => (forgotten.value = undefined), UNDO_MS)
    if (hadFocus) focusAfterForget = index
  } catch (error) {
    actionFailure.value = { action: 'forgetFailed', error: readableError(error) }
  }
}

async function undoForget(): Promise<void> {
  const environment = forgotten.value
  if (!environment) return
  forgotten.value = undefined
  clearTimeout(forgottenTimer)
  actionFailure.value = undefined
  try {
    await useEnvironmentStore().restore({ path: environment.path })
  } catch (error) {
    actionFailure.value = { action: 'restoreFailed', error: readableError(error) }
  }
}

async function openRecent(path: string): Promise<void> {
  if (busy.value) return
  opening.value = path
  actionFailure.value = undefined
  try {
    await api.environments.open(path)
  } catch (error) {
    actionFailure.value = { action: 'openFailed', error: readableError(error) }
  } finally {
    opening.value = undefined
  }
}

/** Pfeil hoch und runter, Pos1 und Ende gehen durch die Liste; Tab bleibt beim Wechsel zwischen Karte und ✕. */
function moveFocus(event: KeyboardEvent): void {
  const items = entries()
  const index = items.indexOf(document.activeElement as HTMLElement)
  if (index < 0) return
  const next = nextEntryIndex(event.key, index, items.length)
  if (next === undefined) return
  event.preventDefault()
  items[next]?.focus()
}
</script>

<template>
  <main class="start">
    <header>
      <BrandLogo class="logo" />
      <h1 class="page-title">{{ t.start.title }}</h1>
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
      <!-- Zwei Sätze für den ersten Start: was Minimap tut und der nächste Schritt (L8, U4). -->
      <p class="intro">{{ t.start.intro }}</p>
    </header>

    <!-- Hinweise stehen über der Liste, nicht darunter: Bei vielen Ordnern blieben sie sonst unsichtbar. -->
    <div class="notices">
      <div v-if="notice" class="notice window-notice" role="alert">
        <p>{{ notice.message }}</p>
        <p v-if="notice.detail" class="notice-detail">{{ notice.detail }}</p>
        <button type="button" class="button quiet" @click="notice = undefined">
          {{ t.environment.view.closeNotice }}
        </button>
      </div>
      <div v-if="actionFailure" class="notice error" role="alert">
        <p>{{ t.start[actionFailure.action](actionFailure.error.text) }}</p>
        <ErrorDetails :error="actionFailure.error" />
        <button type="button" class="button quiet" @click="actionFailure = undefined">
          {{ t.environment.view.closeNotice }}
        </button>
      </div>
      <p v-if="forgotten" class="undo" role="status">
        <span>{{ t.start.forgotten(forgotten.name) }}</span>
        <button ref="undoButton" type="button" class="button quiet" @click="undoForget">{{ t.start.undo }}</button>
      </p>
      <p v-if="overviewFailed" class="overview-failed" role="status">
        <span>{{ t.start.overviewFailed }}</span>
        <button type="button" class="button quiet" @click="loadOverviews()">{{ t.start.retry }}</button>
      </p>
      <LoadingNotice v-if="busy" class="visually-hidden" :label="t.start.opening" />
    </div>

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
    <LoadingNotice v-else-if="!environments" :label="t.start.loadingEnvironments" />
    <ul v-else ref="list" class="cards" aria-labelledby="recent-heading" @keydown="moveFocus">
      <RecentCard
        v-for="({ environment, overview }, index) in cards"
        :key="environment.path"
        :environment="environment"
        :overview="overview"
        :opening="opening"
        @open="openRecent(environment.path)"
        @forget="forget(environment, index)"
      />
    </ul>
  </main>
</template>

<style scoped>
.start {
  width: min(660px, calc(100% - 36px));
  margin: clamp(24px, 8vh, 85px) auto;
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

.open-icon.spinner {
  width: 14px;
  height: 14px;
  box-sizing: border-box;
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

/* Hinweise: über der Liste, eng zum Kopf, mit Luft zur Überschrift darunter. */
.notices {
  display: grid;
  gap: 8px;
  margin-top: 24px;
}

.notices:empty {
  display: none;
}

.notice {
  display: grid;
  justify-items: start;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  background: var(--surface);
  overflow-wrap: anywhere;
}

.notice.error {
  border-color: var(--red-line);
  background: var(--red-bg);
}

.notice p {
  margin: 0;
}

.notice .notice-detail {
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
}

.undo,
.overview-failed {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  margin: 0;
  color: var(--muted);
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
