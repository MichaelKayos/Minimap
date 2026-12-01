<script setup lang="ts">
import { onUnmounted } from 'vue'
import { useSessionsStore } from '../stores/sessions'
import { useTerminalsStore } from '../stores/terminals'
import RenameButton from './RenameButton.vue'
import ResumeButton from './ResumeButton.vue'

/** Die beendeten Sessions der Umgebung, jede mit „Fortsetzen“. */
defineEmits<{ back: [] }>()

const store = useSessionsStore()
const terminals = useTerminalsStore()

// Wer die Liste verlässt, verwirft die Meldungen eines gescheiterten Fortsetzens.
onUnmounted(() => {
  for (const { id } of store.ended ?? []) terminals.resumeFailures.delete(id)
})
</script>

<template>
  <div class="ended">
    <header>
      <button type="button" class="button back" @click="$emit('back')">◀ Raster</button>
      <h1>Beendet</h1>
    </header>
    <div class="body">
      <p v-if="store.failure" class="notice">
        Die Sessions ließen sich nicht laden: {{ store.failure }}
      </p>
      <p v-else-if="!store.ended" class="notice">Sessions werden geladen …</p>
      <p v-else-if="!store.ended.length" class="notice">Keine beendeten Sessions.</p>
      <ul v-else>
        <li v-for="session in store.ended" :key="session.id">
          <div class="row">
            <button type="button" class="title" @click="terminals.openSession(session)">
              {{ session.title ?? '–' }}
            </button>
            <RenameButton :session="session" />
            <ResumeButton :session="session" />
          </div>
          <p v-if="terminals.resumeFailures.get(session.id)" class="failure" role="alert">
            Fortsetzen nicht möglich: {{ terminals.resumeFailures.get(session.id) }}
          </p>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.ended {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

header {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 16px 0;
}

h1 {
  margin: 0;
  font-size: 14px;
}

.body {
  flex: 1;
  min-height: 0;
  padding: 16px;
  overflow: auto;
}

.notice {
  margin: 0;
  color: #9d9d9d;
  overflow-wrap: anywhere;
}

ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  padding: 6px 0;
  border-bottom: 1px solid #3c3c3c;
  overflow-wrap: anywhere;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.title {
  flex: 1;
  min-width: 0;
  padding: 0;
  font: inherit;
  color: inherit;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
  overflow-wrap: anywhere;
}

.title:hover {
  text-decoration: underline;
}

/* Die Meldung von `claude` hat eigene Zeilen. */
.failure {
  margin: 6px 0 0;
  white-space: pre-wrap;
}
</style>
