<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { RecentEnvironment } from '../../../shared/environment'
import type { SessionOverviews } from '../../../shared/session'
import { timeFormat } from '../format'
import { statusClass, statusLabels } from '../status'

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
      <h1>Minimap</h1>
      <button type="button" class="open" @click="chooseEnvironment()">
        ＋ Ordner öffnen
      </button>
    </header>
    <p v-if="failure" class="muted">Die Liste ließ sich nicht laden: {{ failure }}</p>
    <p v-else-if="environments?.length === 0" class="muted">Noch keine Umgebung geöffnet.</p>
    <ul v-else class="cards">
      <li v-for="{ environment, overview } in cards" :key="environment.path">
        <button
          type="button"
          class="card"
          :class="statusClass(overview?.status)"
          @click="openEnvironment(environment.path)"
        >
          <span class="name">{{ environment.name }}</span>
          <span class="muted path">{{ environment.path }}</span>
          <span v-if="overview">
            {{ sessionCount(overview.count) }}
            <template v-if="overview.status">
              · <span class="status-word">{{ statusLabels[overview.status] }}</span>
            </template>
          </span>
          <span v-else class="muted">– Sessions</span>
          <span class="muted">{{ timeFormat.format(environment.openedAt) }}</span>
        </button>
      </li>
    </ul>
  </main>
</template>

<style scoped>
.start {
  padding: 24px;
}

header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

h1 {
  margin: 0;
  font-size: 20px;
}

.open {
  padding: 6px 14px;
  font: inherit;
  color: #fff;
  background: #0e639c;
  border: 0;
  border-radius: 4px;
  cursor: pointer;
}

.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
  margin: 24px 0 0;
  padding: 0;
  list-style: none;
}

.cards li {
  display: grid;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 16px;
  font: inherit;
  color: inherit;
  text-align: left;
  background: #252526;
  border: 1px solid var(--status-color, #3c3c3c);
  border-radius: 6px;
  cursor: pointer;
}

.card:hover {
  background: #2a2d2e;
}

.name {
  font-weight: 600;
}

.name,
.path {
  overflow-wrap: anywhere;
}

.muted {
  color: #9d9d9d;
}
</style>
