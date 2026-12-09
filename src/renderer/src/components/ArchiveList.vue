<script setup lang="ts">
import { useSessionsStore } from '../stores/sessions'
import { useTerminalsStore } from '../stores/terminals'
import { useMessages } from '../composables/use-i18n'
import SessionListLabel from './SessionListLabel.vue'
import SessionListPage from './SessionListPage.vue'

/** Die archivierten Sessions der Umgebung. Ein Eintrag öffnet die Leseansicht (U13). */
defineEmits<{ back: [] }>()

const store = useSessionsStore()
const terminals = useTerminalsStore()
const t = useMessages()
</script>

<template>
  <SessionListPage
    class="archive"
    :title="t.sessionDialogs.lists.archive"
    :sessions="store.archived"
    :empty="t.sessionDialogs.lists.noArchived"
    @back="$emit('back')"
  >
    <template #default="{ session }">
      <!-- Wie in „Beendet“: wann zuletzt, und eine Zeile der letzten Nachricht (U13). -->
      <button type="button" class="title" :title="t.sessionDialogs.lists.openReading" @click="terminals.openSession(session)">
        <SessionListLabel :session="session" />
        <!-- Ein Klick öffnet die Leseansicht: der Pfeil sagt es (F19). -->
        <svg class="row-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4" /></svg>
      </button>
    </template>
  </SessionListPage>
</template>

<style scoped>
.title {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 54px;
  /* Ohne seitlichen Abstand: Der Text steht an der Kante der Überschrift (F18). */
  padding: 8px 0;
  font: inherit;
  font-weight: 630;
  color: inherit;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}

.row-arrow {
  width: 14px;
  height: 14px;
  color: var(--muted);
  fill: none;
  stroke: currentColor;
  stroke-width: 1.3;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.title:hover .row-arrow {
  color: var(--accent);
}
</style>
