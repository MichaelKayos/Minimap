<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { RecentEnvironment } from '../../../shared/environment'
import type { SessionOverviews } from '../../../shared/session'
import { timeFormat } from '../format'
import { statusClass, statusLabels } from '../status'
import AppIcon from './AppIcon.vue'

const environments = ref<RecentEnvironment[]>()
const failure = ref('')
const overviews = ref<SessionOverviews>({})
let reports = 0
/** Jede Umgebung mit ihrer Übersicht, soweit es schon eine gibt. */
const cards = computed(() =>
  environments.value?.map((environment) => ({
    environment,
    overview: overviews.value[environment.path]
  }))
)
const unsubscribe: (() => void)[] = []

async function loadOverviews(): Promise<void> {
  const reportsBefore = reports
  try {
    const loaded = await window.minimap.sessionOverviews()
    // Ein inzwischen gemeldeter Stand ist neuer.
    if (reports === reportsBefore) overviews.value = loaded
  } catch (error) {
    // Die Karten bleiben ohne Zahl, bis ein neuer Stand gemeldet wird.
    console.error('Sessions je Umgebung laden:', error)
  }
}

function sessionCount(count: number): string {
  return count === 1 ? '1 Session' : `${count} Sessions`
}

onMounted(async () => {
  unsubscribe.push(
    window.minimap.onRecentEnvironmentsChanged((list) => {
      environments.value = list
      failure.value = ''
      // Eine neue Umgebung hat noch keine Zahl.
      void loadOverviews()
    }),
    window.minimap.onSessionOverviewsChanged((latest) => {
      reports += 1
      overviews.value = latest
    })
  )
  void loadOverviews()
  try {
    environments.value = await window.minimap.recentEnvironments()
  } catch (error) {
    failure.value = String(error)
  }
})
onUnmounted(() => unsubscribe.forEach((stop) => stop()))

// Im Template gibt es `window` nicht.
const { chooseEnvironment, openEnvironment } = window.minimap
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
    <p v-else-if="!environments" class="muted" role="status">Umgebungen werden geladen …</p>
    <ul v-else class="cards">
      <li v-for="{ environment, overview } in cards" :key="environment.path">
        <button
          type="button"
          class="card"
          :class="statusClass(overview?.status)"
          @click="openEnvironment(environment.path)"
        >
          <AppIcon name="folder" class="folder" />
          <span class="card-label">
            <span class="name">{{ environment.name }}</span>
            <span class="muted path">{{ environment.path }}</span>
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
      </li>
    </ul>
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
  display: grid;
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
