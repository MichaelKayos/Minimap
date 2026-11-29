<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { sessionStatuses } from '../../../shared/session'
import { statusClass, statusLabels } from '../status'
import { useSessionsStore } from '../stores/sessions'
import { useTerminalsStore } from '../stores/terminals'
import ArchiveList from './ArchiveList.vue'
import SessionHeader from './SessionHeader.vue'
import SessionTile from './SessionTile.vue'
import TerminalPane from './TerminalPane.vue'

const store = useSessionsStore()
const terminals = useTerminalsStore()
/** Zeigt statt des Rasters die archivierten Sessions. */
const archiveOpen = ref(false)

// Aus dem Vollbild führt „◀ Raster“ immer ins Raster, auch wenn die Session
// von einem anderen Fenster aus geöffnet wurde, während das Archiv zu sehen war.
watch(
  () => terminals.activeId,
  (activeId) => {
    if (activeId) archiveOpen.value = false
  }
)

onMounted(() => {
  terminals.follow()
  void store.follow()
})

/** Je Status die Zahl der Sessions. Ohne bekannten Stand fehlt sie. */
const counts = computed(() => {
  // Alle, auch archivierte: Auch ihr Status zeigt, dass die Abfrage gelang.
  const all = store.sessions
  // Ohne gelungene Abfrage fehlen bei allen Sessions Status und Ort. Den Ort
  // *App* kennt die App auch ohne Abfrage.
  const known =
    all &&
    (!all.length || all.some((s) => s.status || (s.location && s.location !== 'app')))
  return sessionStatuses.map((status) => ({
    status,
    count: known ? store.inRaster?.filter((session) => session.status === status).length : undefined
  }))
})
</script>

<template>
  <div class="environment">
    <!-- Platz für den Explorer -->
    <aside class="explorer" aria-label="Explorer"></aside>
    <main class="content">
      <!-- v-show, damit das Raster seinen Stand behält. -->
      <div v-show="!terminals.activeId && !archiveOpen" class="overview">
        <div class="top">
          <ul class="counts" aria-label="Sessions je Status">
            <li v-for="{ status, count } in counts" :key="status" :class="statusClass(status)">
              <span class="status-word">{{ count ?? '–' }} {{ statusLabels[status] }}</span>
            </li>
          </ul>
          <button type="button" class="button archive-button" @click="archiveOpen = true">Archiv</button>
        </div>
        <div class="raster">
          <!-- Vorne, damit man nicht erst hinscrollen muss. -->
          <button type="button" class="tile new-session">＋ Neue Session</button>
          <p v-if="store.failure" class="notice">
            Die Sessions ließen sich nicht laden: {{ store.failure }}
          </p>
          <p v-else-if="!store.sessions" class="notice">Sessions werden geladen …</p>
          <SessionTile
            v-for="session in store.inRaster"
            :key="session.id"
            :session="session"
            @open="terminals.open(session.id)"
          />
        </div>
      </div>
      <ArchiveList v-if="archiveOpen" @back="archiveOpen = false" />
      <div v-show="terminals.activeId" class="fullscreen">
        <SessionHeader
          v-if="terminals.activeId"
          :session-id="terminals.activeId"
          :sessions="store.sessions ?? []"
          @back="terminals.back"
          @open="terminals.open"
        />
        <div class="terminals">
          <TerminalPane
            v-for="id in terminals.openIds"
            v-show="id === terminals.activeId"
            :key="id"
            :session-id="id"
            :visible="id === terminals.activeId"
          />
        </div>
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

.content {
  display: grid;
  grid-template-rows: minmax(0, 1fr);
  min-height: 0;
}

.overview,
.fullscreen {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.terminals {
  position: relative;
  flex: 1;
  min-height: 0;
}

.top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 16px 0;
}

.counts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 20px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.archive-button {
  flex-shrink: 0;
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
