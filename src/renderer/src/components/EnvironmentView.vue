<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { sessionStatuses } from '../../../shared/session'
import { statusClass, statusLabels } from '../status'
import { useSessionsStore } from '../stores/sessions'
import SessionTile from './SessionTile.vue'

const store = useSessionsStore()
onMounted(store.follow)

/** Je Status die Zahl der Sessions. Ohne bekannten Stand fehlt sie. */
const counts = computed(() => {
  const sessions = store.sessions
  // Ohne gelungene Abfrage fehlen bei allen Sessions Status und Ort.
  const known = sessions && (!sessions.length || sessions.some((s) => s.status || s.location))
  return sessionStatuses.map((status) => ({
    status,
    count: known ? sessions.filter((session) => session.status === status).length : undefined
  }))
})
</script>

<template>
  <div class="environment">
    <!-- Platz für den Explorer -->
    <aside class="explorer" aria-label="Explorer"></aside>
    <main class="overview">
      <ul class="counts" aria-label="Sessions je Status">
        <li v-for="{ status, count } in counts" :key="status" :class="statusClass(status)">
          <span class="status-word">{{ count ?? '–' }} {{ statusLabels[status] }}</span>
        </li>
      </ul>
      <div class="raster">
        <p v-if="store.failure" class="notice">
          Die Sessions ließen sich nicht laden: {{ store.failure }}
        </p>
        <p v-else-if="!store.sessions" class="notice">Sessions werden geladen …</p>
        <SessionTile v-for="session in store.sessions" :key="session.id" :session="session" />
        <button type="button" class="tile new-session">＋ Neue Session</button>
      </div>
    </main>
  </div>
</template>

<style scoped>
.environment {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  height: 100vh;
}

.explorer {
  overflow: auto;
  background: #252526;
  border-right: 1px solid #3c3c3c;
}

.overview {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.counts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 20px;
  margin: 0;
  padding: 12px 16px 0;
  list-style: none;
}

.raster {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  grid-auto-rows: 220px;
  align-content: start;
  gap: 12px;
  padding: 16px;
  overflow: auto;
}

.notice {
  margin: 0;
  color: #9d9d9d;
  overflow-wrap: anywhere;
}

.new-session {
  font: inherit;
  color: #9d9d9d;
  background: none;
  border: 1px dashed #5a5a5a;
  border-radius: 6px;
  cursor: pointer;
}

.new-session:hover {
  color: #cccccc;
  border-color: #8a8a8a;
}
</style>
