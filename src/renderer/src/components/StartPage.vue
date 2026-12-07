<script setup lang="ts">
import { onWindowNotice } from '../window-notices'
import { computed, nextTick, onMounted, onUnmounted, ref, useTemplateRef } from 'vue'
import type { RecentEnvironment } from '../../../shared/environment'
import type { WindowNotice } from '../../../shared/contract/app'
import type { SessionOverviews } from '../../../shared/session'
import { api } from '../app/api'
import { formatTime, formatWhen } from '../format'
import { readableError, type ReadableError } from '../readable-error'
import { useMessages } from '../i18n'
import { shortcutsFor } from '../shortcuts'
import { statusClass, statusHint, sessionStatusWord } from '../status'
import AppIcon from './AppIcon.vue'
import BrandLogo from './BrandLogo.vue'
import ErrorDetails from './ErrorDetails.vue'
import LoadingNotice from './LoadingNotice.vue'

const environments = ref<RecentEnvironment[]>()
/** Die Liste ließ sich nicht laden: Statt der Karten steht der Fehler da. */
const failure = ref<ReadableError>()
/** Öffnen, Entfernen oder Rückgängig scheiterte: ein Hinweis über der Liste, die Karten bleiben. */
const actionFailure = ref<{ action: 'openFailed' | 'forgetFailed' | 'restoreFailed'; error: ReadableError }>()
const overviews = ref<SessionOverviews>({})
const overviewUnavailable = ref(false)
const opening = ref<string>()
let overviewRevision = 0
/** Jede Umgebung mit ihrer Übersicht, soweit es schon eine gibt. */
const cards = computed(() =>
  environments.value?.map((environment) => ({
    environment,
    overview: overviews.value[environment.path]
  }))
)
/** Wie viele Ordner eine Session haben, die dich braucht: Das steht zuerst da. */
const needYou = computed(
  () => cards.value?.filter(({ environment, overview }) => !environment.missing && overview?.status === 'needs-you').length ?? 0
)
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
  const revision = ++overviewRevision
  try {
    const loaded = await api.sessions.overviews()
    // Eine spätere Anfrage oder Meldung kann schneller gewesen sein.
    if (revision !== overviewRevision) return
    overviews.value = loaded
    overviewUnavailable.value = false
  } catch {
    if (revision !== overviewRevision) return
    overviewUnavailable.value = true
  }
}

let environmentsReported = false

async function loadEnvironments(): Promise<void> {
  try {
    const loaded = await api.environments.recent()
    if (!environmentsReported) environments.value = loaded
    failure.value = undefined
  } catch (error) {
    if (!environmentsReported) failure.value = readableError(error)
  }
}

/** „Erneut versuchen“ nach einer Liste, die sich nicht laden ließ. */
function retryList(): void {
  failure.value = undefined
  environments.value = undefined
  environmentsReported = false
  void loadEnvironments()
  void loadOverviews()
}

onMounted(() => {
  unsubscribe.push(
    api.environments.onRecentChanged((list) => {
      environmentsReported = true
      environments.value = list
      failure.value = undefined
      // Eine neue Umgebung hat noch keine Zahl.
      void loadOverviews()
      void restoreFocus()
    }),
    api.sessions.onOverviewsChanged((latest) => {
      overviewRevision += 1
      overviews.value = latest
      overviewUnavailable.value = false
    }),
    onWindowNotice((shown) => (notice.value = shown))
  )
  void loadOverviews()
  void loadEnvironments()
})
onUnmounted(() => {
  unsubscribe.forEach((stop) => stop())
  clearTimeout(forgottenTimer)
})

// Im Template gibt es `window` nicht.
const { choose: chooseEnvironment } = api.environments

/** Der eben entfernte Eintrag, solange „Rückgängig“ geht (U19). */
const forgotten = ref<RecentEnvironment>()
let forgottenTimer: ReturnType<typeof setTimeout> | undefined
const UNDO_MS = 8000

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
  const target = items[Math.min(index, items.length - 1)] ?? undoButton.value
  target?.focus()
}

/** Nur aus der Liste: Ordner und Sessions bleiben. Die neue Liste kommt als Meldung. */
async function forget(environment: RecentEnvironment, index: number): Promise<void> {
  actionFailure.value = undefined
  // Nur wenn der Fokus in der Liste war, etwa nach Entf oder ✕; ein Klick mit der Maus lässt ihn, wo er ist.
  const hadFocus = list.value?.contains(document.activeElement) ?? false
  try {
    await api.environments.forget(environment.path)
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
    await api.environments.restore({ path: environment.path })
  } catch (error) {
    actionFailure.value = { action: 'restoreFailed', error: readableError(error) }
  }
}

async function openRecent(path: string): Promise<void> {
  if (opening.value) return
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
  const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: items.length - 1 }[event.key]
  if (next === undefined) return
  event.preventDefault()
  items[Math.max(0, Math.min(next, items.length - 1))]?.focus()
}
</script>

<template>
  <main class="start">
    <header>
      <BrandLogo class="logo" />
      <h1>{{ t.start.title }}</h1>
      <button
        type="button"
        class="button primary open"
        :title="shortcut.titled(t.start.openFolder, 'openFolder')"
        :aria-keyshortcuts="shortcut.command('openFolder').replace('Cmd', 'Meta').replace('Ctrl', 'Control')"
        @click="chooseEnvironment()"
      >
        <AppIcon name="plus" />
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
        <button type="button" class="button quiet" @click="notice = undefined">{{ t.environment.view.closeNotice }}</button>
      </div>
      <div v-if="actionFailure" class="notice error" role="alert">
        <p>{{ t.start[actionFailure.action](actionFailure.error.text) }}</p>
        <ErrorDetails :error="actionFailure.error" />
        <button type="button" class="button quiet" @click="actionFailure = undefined">{{ t.environment.view.closeNotice }}</button>
      </div>
      <p v-if="forgotten" class="undo" role="status">
        <span>{{ t.start.forgotten(forgotten.name) }}</span>
        <button ref="undoButton" type="button" class="button quiet" @click="undoForget">{{ t.start.undo }}</button>
      </p>
      <p v-if="overviewUnavailable && cards?.length" class="overview-failed" role="status">
        <span>{{ t.start.overviewFailed }}</span>
        <button type="button" class="button quiet" @click="loadOverviews()">{{ t.start.retry }}</button>
      </p>
      <LoadingNotice v-if="opening" class="visually-hidden" :label="t.start.opening" />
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
    <div v-else-if="environments?.length === 0" class="state empty">
      <p class="empty-title">{{ t.start.noEnvironments }}</p>
      <p>{{ t.start.emptyHint(shortcut.command('openFolder')) }}</p>
    </div>
    <LoadingNotice v-else-if="!environments" :label="t.start.loadingEnvironments" />
    <ul v-else ref="list" class="cards" aria-labelledby="recent-heading" @keydown="moveFocus">
      <li v-for="({ environment, overview }, index) in cards" :key="environment.path">
        <!-- Ein fehlender Ordner öffnet nichts. Die Karte sagt es und bietet das Entfernen an (U19). -->
        <div v-if="environment.missing" class="card missing">
          <AppIcon name="folder" class="folder" />
          <span class="card-label">
            <span class="name" :title="environment.name">{{ environment.name }}</span>
            <span class="path" :title="environment.path">{{ environment.path }}</span>
            <span class="card-details missing-note">{{ t.start.missing }}</span>
          </span>
          <button
            type="button"
            class="button remove-missing"
            data-entry
            @click="forget(environment, index)"
            @keydown.delete.prevent="forget(environment, index)"
          >
            {{ t.start.forget }}
          </button>
        </div>
        <template v-else>
          <button
            type="button"
            class="card"
            :class="statusClass(overview?.status)"
            :disabled="opening !== undefined"
            :aria-busy="opening === environment.path"
            aria-keyshortcuts="Delete"
            data-entry
            @click="openRecent(environment.path)"
            @keydown.delete.prevent="forget(environment, index)"
          >
            <AppIcon name="folder" class="folder" />
            <span class="card-label">
              <span class="name" :title="environment.name">{{ environment.name }}</span>
              <span class="path" :title="environment.path">{{ environment.path }}</span>
              <span class="card-details">
                <template v-if="overview">
                  <span>{{ t.start.sessionCount(overview.count) }}</span>
                  <span v-if="overview.status" class="state-word" :title="statusHint(overview.status)">
                    <span class="status-dot" aria-hidden="true"></span>
                    <span class="status-word">{{ sessionStatusWord(overview.status) }}</span>
                  </span>
                </template>
                <!-- Ohne Übersicht keine Zahl, kein „–“ (L3). -->
                <time :datetime="new Date(environment.openedAt).toISOString()" :title="formatTime(environment.openedAt)">
                  {{ formatWhen(environment.openedAt) }}
                </time>
              </span>
            </span>
            <!-- Platz für ✕, das über der Karte liegt: Name und Pfad laufen nicht darunter. -->
            <span class="forget-slot" aria-hidden="true"></span>
            <span v-if="opening === environment.path" class="spinner" aria-hidden="true"></span>
            <AppIcon v-else name="right" class="arrow" />
          </button>
          <button
            type="button"
            class="button quiet forget"
            :aria-label="t.start.forgetNamed(environment.name)"
            :title="t.start.forget"
            :disabled="opening !== undefined"
            @click="forget(environment, index)"
          >
            <AppIcon name="close" />
          </button>
        </template>
      </li>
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
    "logo title action"
    "intro intro intro";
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
  margin: 0;
  font-size: var(--text-display);
  line-height: 1.2;
  letter-spacing: -0.035em;
}

.open {
  grid-area: action;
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
      "logo title"
      "intro intro"
      "action action";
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

.status-dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: var(--radius-round);
  background: var(--status-color, var(--muted));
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

.card {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 12px 14px;
  font: inherit;
  color: inherit;
  text-align: left;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.card:hover:not(:disabled) {
  background: var(--hover);
  border-color: var(--line-hover);
}

.card:disabled {
  cursor: wait;
}

/* Eine Session in diesem Ordner braucht dich: der Rahmen der Kachel, das Wort steht in der Zeile. */
.card.status-needs-you {
  background: var(--amber-bg);
  border-color: var(--amber-line-strong);
}

.card.status-needs-you:hover:not(:disabled) {
  background: var(--amber-bg-strong);
}

.card.missing {
  cursor: default;
}

.card.missing .folder {
  color: var(--hidden);
}

.missing-note {
  color: var(--red);
  font-weight: 600;
}

.forget-slot {
  flex: none;
  width: 28px;
}

/* Ruhig, bis die Zeile gemeint ist: beim Zeigen auf die Karte oder mit der Tastatur. */
.forget {
  position: absolute;
  top: 50%;
  right: 41px;
  width: 30px;
  min-height: 30px;
  height: 30px;
  padding: 0;
  transform: translateY(-50%);
  opacity: 0;
  transition: opacity 120ms ease;
}

.cards li:hover .forget,
.forget:focus-visible {
  opacity: 1;
}

.forget .ui-icon {
  width: 14px;
  height: 14px;
}

.card-label {
  display: grid;
  flex: 1;
  gap: 1px;
  min-width: 0;
}

.name {
  font-weight: 650;
}

.name,
.path {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.path {
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
}

.card-details {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 0;
  margin-top: 2px;
  color: var(--muted);
  font-size: var(--text-s);
}

/* Der Punkt zwischen den Angaben entfällt, wenn eine Angabe fehlt. */
.card-details > * + *::before {
  content: "·";
  margin: 0 6px;
  color: var(--hidden);
}

.state-word {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.card-details > .state-word::before {
  margin-right: 1px;
}

.card-details time {
  font-variant-numeric: tabular-nums;
}

.folder,
.arrow {
  color: var(--muted);
}

.card:hover:not(:disabled) .arrow,
.card:focus-visible .arrow {
  color: var(--accent);
}

.spinner {
  flex: none;
  width: 14px;
  height: 14px;
  box-sizing: border-box;
  border: 2px solid var(--line);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: turn .9s linear infinite;
}

@keyframes turn {
  to { transform: rotate(1turn); }
}

@media (prefers-reduced-motion: reduce) {
  .spinner { animation: none; }
  .card,
  .forget { transition: none; }
}
</style>
