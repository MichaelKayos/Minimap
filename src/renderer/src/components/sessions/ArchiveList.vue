<script setup lang="ts">
import { useSessionsStore } from '../../stores/sessions'
import { useSessionPanesStore } from '../../stores/session-panes'
import { useMessages } from '../../composables/use-i18n'
import SessionListLabel from './SessionListLabel.vue'
import SessionListPage from './SessionListPage.vue'
import NativeArchiveButton from './NativeArchiveButton.vue'
import NativeManagement from './NativeManagement.vue'
import './session-list-title.css'

/** Die archivierten Sessions der Umgebung. Ein Eintrag öffnet die Leseansicht (U13). */
defineEmits<{ back: [] }>()

const store = useSessionsStore()
const sessionPanes = useSessionPanesStore()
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
      <div class="row">
        <!-- Wie in „Beendet“: wann zuletzt, und eine Zeile der letzten Nachricht (U13). -->
        <button
          type="button"
          class="title"
          :title="t.sessionDialogs.lists.openReading"
          @click="sessionPanes.openSession(session)"
        >
          <SessionListLabel :session="session" />
          <!-- Ein Klick öffnet die Leseansicht: der Pfeil sagt es (F19). -->
          <svg class="line-icon small row-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4" /></svg>
        </button>
        <!-- Nur Agenten-Sessions kommen aus dem Archiv zurück (native-agent-sessions/81). -->
        <template v-if="session.kind === 'native'">
          <NativeArchiveButton :session="session" />
          <NativeManagement :session="session" />
        </template>
      </div>
    </template>
  </SessionListPage>
</template>

<style scoped>
.row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.title {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 54px;
  /* Ohne seitlichen Abstand: Der Text steht an der Kante der Überschrift (F18). */
  padding: 8px 0;
}

/* Wie unter „Beendet“: In schmalen Spalten bricht der Titel über die Knöpfe. */
@container (max-width: 370px) {
  .row {
    flex-wrap: wrap;
    justify-content: flex-start;
  }

  .title {
    flex-basis: 100%;
  }
}

.row-arrow {
  color: var(--muted);
}

.title:hover .row-arrow {
  color: var(--accent);
}
</style>
