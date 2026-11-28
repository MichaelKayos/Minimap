<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import type { RecentEnvironment } from '../../../shared/environment'

const environments = ref<RecentEnvironment[]>()
const failure = ref('')
let unsubscribe: (() => void) | undefined

onMounted(async () => {
  unsubscribe = window.minimap.onRecentEnvironmentsChanged((list) => {
    environments.value = list
    failure.value = ''
  })
  try {
    environments.value = await window.minimap.recentEnvironments()
  } catch (error) {
    failure.value = String(error)
  }
})
onUnmounted(() => unsubscribe?.())

// Im Template gibt es `window` nicht.
const { chooseEnvironment, openEnvironment } = window.minimap

const timeFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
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
      <li v-for="environment in environments" :key="environment.path">
        <button
          type="button"
          class="card"
          @click="openEnvironment(environment.path)"
        >
          <span class="name">{{ environment.name }}</span>
          <span class="muted path">{{ environment.path }}</span>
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
  border: 1px solid #3c3c3c;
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
