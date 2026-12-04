<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { RecentEnvironment } from '../../../shared/environment'
import type { SessionOverviews } from '../../../shared/session'
import { api } from '../app/api'
import { timeFormat } from '../format'
import { statusClass, statusLabels } from '../status'
import AppIcon from './AppIcon.vue'
import LoadingNotice from './LoadingNotice.vue'

const environments = ref<RecentEnvironment[]>()
const failure = ref('')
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

function sessionCount(count: number): string {
  return count === 1 ? '1 Session' : `${count} Sessions`
}

onMounted(async () => {
  let environmentsReported = false
  unsubscribe.push(
    window.minimap.environments.onRecentChanged((list) => {
      environmentsReported = true
      environments.value = list
      failure.value = ''
      // Eine neue Umgebung hat noch keine Zahl.
      void loadOverviews()
    }),
    window.minimap.sessions.onOverviewsChanged((latest) => {
      overviewRevision += 1
      overviews.value = latest
      overviewUnavailable.value = false
    })
  )
  void loadOverviews()
  try {
    const list = await window.minimap.environments.recent()
    if (!environmentsReported) environments.value = list
  } catch (error) {
    if (!environmentsReported) failure.value = String(error)
  }
})
onUnmounted(() => unsubscribe.forEach((stop) => stop()))

// Im Template gibt es `window` nicht.
const { choose: chooseEnvironment } = window.minimap.environments

/** Nur aus der Liste: Ordner und Sessions bleiben. Die neue Liste kommt als Meldung. */
async function forget(path: string): Promise<void> {
  try {
    await api.environments.forget(path)
  } catch (error) {
    failure.value = String(error)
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
      <h1>Startseite</h1>
      <button type="button" class="button primary open" @click="chooseEnvironment()">
        <AppIcon name="plus" />
        Ordner öffnen
      </button>
    </header>
    <h2>Zuletzt geöffnet</h2>
    <p v-if="failure" class="muted" role="alert">Die Liste ließ sich nicht laden: {{ failure }}</p>
    <p v-else-if="environments?.length === 0" class="muted">Noch keine Umgebung geöffnet.</p>
    <LoadingNotice v-else-if="!environments" label="Umgebungen werden geladen …" />
    <ul v-else class="cards">
      <li v-for="{ environment, overview } in cards" :key="environment.path">
        <button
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
              {{ sessionCount(overview.count) }}
              <template v-if="overview.status">
                · <span class="status-word">{{ statusLabels[overview.status] }}</span>
              </template>
              · <time>{{ timeFormat.format(environment.openedAt) }}</time>
            </span>
            <span v-else class="muted card-details">
              – Sessions · <time>{{ timeFormat.format(environment.openedAt) }}</time>
            </span>
          </span>
          <AppIcon name="right" class="arrow" />
        </button>
        <button
          type="button"
          class="button quiet forget"
          :aria-label="`${environment.name} aus der Liste entfernen`"
          title="Aus der Liste entfernen"
          :disabled="opening !== undefined"
          @click="forget(environment.path)"
        >
          <AppIcon name="trash" />
        </button>
      </li>
    </ul>
    <LoadingNotice v-if="opening" class="opening" label="Umgebung wird geöffnet …" />
    <p v-if="overviewUnavailable && cards?.length" class="muted" role="status">
      Die Session-Übersicht konnte nicht aktualisiert werden.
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
  justify-content: space-between;
  gap: 16px;
}

h1 {
  margin: 0;
  font-size: 29px;
  line-height: 1.2;
  letter-spacing: -0.035em;
}

h2 {
  margin: 28px 0 10px;
  font-size: 14px;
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
.cards li .card {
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
  border-radius: 9px;
  cursor: pointer;
}

.card:hover {
  background: var(--hover);
  border-color: #46546a;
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
  font-size: 12px;
}

.folder,
.arrow {
  color: var(--accent);
}
</style>
