<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { RecentEnvironment } from '../../../shared/environment'
import type { WindowNotice } from '../../../shared/contract/app'
import type { SessionOverviews } from '../../../shared/session'
import { api } from '../app/api'
import { formatTime } from '../format'
import { readableError, type ReadableError } from '../readable-error'
import { useMessages } from '../i18n'
import { statusClass, statusWord } from '../status'
import AppIcon from './AppIcon.vue'
import BrandLogo from './BrandLogo.vue'
import ErrorDetails from './ErrorDetails.vue'
import LoadingNotice from './LoadingNotice.vue'

const environments = ref<RecentEnvironment[]>()
const failure = ref<ReadableError>()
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
const unsubscribe: (() => void)[] = []
const t = useMessages()
/** Eine Meldung des Hauptprozesses für dieses Fenster, etwa ein Ordner, der sich nicht öffnen ließ (U8). */
const notice = ref<WindowNotice>()

async function loadOverviews(): Promise<void> {
  const revision = ++overviewRevision
  try {
    const loaded = await window.minimap.sessions.overviews()
    // Eine spätere Anfrage oder Meldung kann schneller gewesen sein.
    if (revision !== overviewRevision) return
    overviews.value = loaded
    overviewUnavailable.value = false
  } catch {
    if (revision !== overviewRevision) return
    overviewUnavailable.value = true
  }
}


onMounted(async () => {
  let environmentsReported = false
  unsubscribe.push(
    window.minimap.environments.onRecentChanged((list) => {
      environmentsReported = true
      environments.value = list
      failure.value = undefined
      // Eine neue Umgebung hat noch keine Zahl.
      void loadOverviews()
    }),
    window.minimap.sessions.onOverviewsChanged((latest) => {
      overviewRevision += 1
      overviews.value = latest
      overviewUnavailable.value = false
    }),
    api.app.onNotice((shown) => (notice.value = shown))
  )
  void loadOverviews()
  try {
    const list = await window.minimap.environments.recent()
    if (!environmentsReported) environments.value = list
  } catch (error) {
    if (!environmentsReported) failure.value = readableError(error)
  }
})
onUnmounted(() => {
  unsubscribe.forEach((stop) => stop())
  clearTimeout(forgottenTimer)
})

// Im Template gibt es `window` nicht.
const { choose: chooseEnvironment } = window.minimap.environments

/** Der eben entfernte Eintrag, solange „Rückgängig“ geht (U19). */
const forgotten = ref<RecentEnvironment>()
let forgottenTimer: ReturnType<typeof setTimeout> | undefined
const UNDO_MS = 8000

/** Nur aus der Liste: Ordner und Sessions bleiben. Die neue Liste kommt als Meldung. */
async function forget(environment: RecentEnvironment): Promise<void> {
  try {
    await api.environments.forget(environment.path)
    forgotten.value = environment
    clearTimeout(forgottenTimer)
    forgottenTimer = setTimeout(() => (forgotten.value = undefined), UNDO_MS)
  } catch (error) {
    failure.value = readableError(error)
  }
}

async function undoForget(): Promise<void> {
  const environment = forgotten.value
  if (!environment) return
  forgotten.value = undefined
  clearTimeout(forgottenTimer)
  try {
    await api.environments.restore({ path: environment.path, openedAt: environment.openedAt })
  } catch (error) {
    failure.value = readableError(error)
  }
}

async function openRecent(path: string): Promise<void> {
  if (opening.value) return
  opening.value = path
  try {
    await window.minimap.environments.open(path)
  } finally {
    opening.value = undefined
  }
}
</script>

<template>
  <main class="start">
    <header>
      <BrandLogo class="logo" />
      <div class="intro">
        <h1>{{ t.start.title }}</h1>
        <!-- Zwei Sätze für den ersten Start: was Minimap tut und der nächste Schritt (L8, U4). -->
        <p>{{ t.start.intro }}</p>
      </div>
      <button type="button" class="button primary open" @click="chooseEnvironment()">
        <AppIcon name="plus" />
        {{ t.start.openFolder }}
      </button>
    </header>
    <h2>{{ t.start.recent }}</h2>
    <div v-if="failure" class="muted" role="alert">
      {{ t.start.listFailed(failure.text) }}
      <ErrorDetails :error="failure" />
    </div>
    <p v-else-if="environments?.length === 0" class="muted">{{ t.start.noEnvironments }}</p>
    <LoadingNotice v-else-if="!environments" :label="t.start.loadingEnvironments" />
    <ul v-else class="cards">
      <li v-for="{ environment, overview } in cards" :key="environment.path">
        <!-- Ein fehlender Ordner öffnet nichts. Die Karte sagt es und bietet das Entfernen an (U19). -->
        <div v-if="environment.missing" class="card missing">
          <AppIcon name="folder" class="folder" />
          <span class="card-label">
            <span class="name" :title="environment.name">{{ environment.name }}</span>
            <span class="muted path" :title="environment.path">{{ environment.path }}</span>
            <span class="card-details missing-note">{{ t.start.missing }}</span>
          </span>
          <button type="button" class="button remove-missing" @click="forget(environment)">
            {{ t.start.forget }}
          </button>
        </div>
        <button
          v-else
          type="button"
          class="card"
          :class="statusClass(overview?.status)"
          :disabled="opening !== undefined"
          @click="openRecent(environment.path)"
        >
          <AppIcon name="folder" class="folder" />
          <span class="card-label">
            <span class="name" :title="environment.name">{{ environment.name }}</span>
            <span class="muted path" :title="environment.path">{{ environment.path }}</span>
            <span v-if="overview" class="muted card-details">
              {{ t.start.sessionCount(overview.count) }}
              <template v-if="overview.status">
                · <span class="status-word">{{ statusWord(overview.status) }}</span>
              </template>
              · <time>{{ formatTime(environment.openedAt) }}</time>
            </span>
            <!-- Ohne Übersicht keine Zahl, kein „–“ (L3). -->
            <span v-else class="muted card-details">
              <time>{{ formatTime(environment.openedAt) }}</time>
            </span>
          </span>
          <AppIcon name="right" class="arrow" />
        </button>
        <button
          v-if="!environment.missing"
          type="button"
          class="button quiet forget"
          :aria-label="t.start.forgetNamed(environment.name)"
          :title="t.start.forget"
          :disabled="opening !== undefined"
          @click="forget(environment)"
        >
          <AppIcon name="close" />
        </button>
      </li>
    </ul>
    <LoadingNotice v-if="opening" class="opening" :label="t.start.opening" />
    <p v-if="forgotten" class="undo" role="status">
      {{ t.start.forgotten(forgotten.name) }}
      <button type="button" class="button quiet" @click="undoForget">{{ t.start.undo }}</button>
    </p>
    <div v-if="notice" class="window-notice" role="alert">
      <p>{{ notice.message }}</p>
      <p v-if="notice.detail" class="notice-detail">{{ notice.detail }}</p>
      <button type="button" class="button quiet" @click="notice = undefined">{{ t.environment.view.closeNotice }}</button>
    </div>
    <p v-if="overviewUnavailable && cards?.length" class="muted" role="status">
      {{ t.start.overviewFailed }}
    </p>
  </main>
</template>

<style scoped>
.start {
  width: min(660px, calc(100% - 36px));
  margin: clamp(24px, 8vh, 85px) auto;
}

header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}

.logo {
  flex: none;
  width: 52px;
  height: 52px;
}

.intro {
  flex: 1 1 280px;
  min-width: 0;
}

.intro p {
  margin: 6px 0 0;
  color: var(--muted);
  line-height: 1.5;
}

.card.missing {
  cursor: default;
}

.card.missing:hover {
  background: var(--surface);
  border-color: var(--line);
}

.missing-note {
  color: var(--amber);
}

.card.missing .folder {
  color: var(--muted);
}

.window-notice {
  display: grid;
  justify-items: start;
  gap: 6px;
  margin: 12px 0 0;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  background: var(--surface);
  overflow-wrap: anywhere;
}

.window-notice p {
  margin: 0;
}

.window-notice .notice-detail {
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
}

.undo {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 12px 0 0;
  color: var(--muted);
}

h1 {
  margin: 0;
  font-size: var(--text-display);
  line-height: 1.2;
  letter-spacing: -0.035em;
}

h2 {
  margin: 28px 0 10px;
  font-size: var(--text-base);
}

.cards {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.cards li {
  position: relative;
  display: grid;
}

/* Rechts in der Karte, hinter dem Pfeil. Die Karte lässt dafür Platz. */
.cards li .card:not(.missing) {
  padding-right: 52px;
}

.forget {
  position: absolute;
  top: 50%;
  right: 12px;
  width: 30px;
  min-height: 30px;
  padding: 0;
  transform: translateY(-50%);
}

.forget:hover:not(:disabled) {
  color: var(--red);
}

.card {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
  padding: 13px;
  font: inherit;
  color: inherit;
  text-align: left;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
}

.card:hover {
  background: var(--hover);
  border-color: var(--line-strong);
}

.card:disabled {
  cursor: wait;
}

.opening {
  margin-top: 12px;
}

.card-label {
  display: grid;
  flex: 1;
  min-width: 0;
}

.name {
  font-weight: 650;
}

.name, .path {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.muted {
  color: var(--muted);
  overflow-wrap: anywhere;
}

.path,
.card-details {
  font-size: var(--text-s);
}

.folder,
.arrow {
  color: var(--accent);
}
</style>
