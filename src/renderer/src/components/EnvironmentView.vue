<script setup lang="ts">
import { onMounted } from 'vue'
import { useSessionsStore } from '../stores/sessions'
import SessionTile from './SessionTile.vue'

const store = useSessionsStore()
onMounted(store.follow)
</script>

<template>
  <div class="environment">
    <!-- Platz für den Explorer -->
    <aside class="explorer" aria-label="Explorer"></aside>
    <main class="raster">
      <p v-if="store.failure" class="notice">
        Die Sessions ließen sich nicht laden: {{ store.failure }}
      </p>
      <p v-else-if="!store.sessions" class="notice">Sessions werden geladen …</p>
      <SessionTile v-for="session in store.sessions" :key="session.id" :session="session" />
      <button type="button" class="tile new-session">＋ Neue Session</button>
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

.raster {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  grid-auto-rows: 200px;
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
