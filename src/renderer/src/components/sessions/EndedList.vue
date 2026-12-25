<script setup lang="ts">
import { onUnmounted } from 'vue'
import { useSessionsStore } from '../../stores/sessions'
import { useSessionPanesStore } from '../../stores/session-panes'
import { useTerminalsStore } from '../../stores/terminals'
import { useMessages } from '../../composables/use-i18n'
import RenameButton from './RenameButton.vue'
import NativeManagement from './NativeManagement.vue'
import NativeArchiveButton from './NativeArchiveButton.vue'
import ResumeButton from './ResumeButton.vue'
import SessionListLabel from './SessionListLabel.vue'
import SessionListPage from './SessionListPage.vue'
import './session-list-title.css'

/** Die beendeten Sessions der Umgebung, jede mit „Fortsetzen“. */
defineEmits<{ back: [] }>()

const store = useSessionsStore()
const t = useMessages()
const terminals = useTerminalsStore()
const sessionPanes = useSessionPanesStore()

// Wer die Liste verlässt, verwirft die Meldungen eines gescheiterten Fortsetzens.
onUnmounted(() => {
  for (const { id } of store.ended ?? []) terminals.resumeFailures.delete(id)
})
</script>

<template>
  <SessionListPage
    class="ended"
    :title="t.sessionDialogs.lists.ended"
    :sessions="store.ended"
    :empty="t.sessionDialogs.lists.noEnded"
    @back="$emit('back')"
  >
    <template #default="{ session }">
      <div class="entry">
        <div class="row">
          <!-- Je Eintrag: wann zuletzt, und eine Zeile der letzten Nachricht (U13). -->
          <button type="button" class="title" @click="sessionPanes.openSession(session)">
            <SessionListLabel :session="session" />
          </button>
          <RenameButton :session="session" />
          <template v-if="session.kind === 'native'">
            <NativeArchiveButton :session="session" />
            <NativeManagement :session="session" />
          </template>
          <ResumeButton :session="session" />
        </div>
        <p
          v-if="terminals.resumeFailures.get(session.id)"
          class="failure"
          role="alert"
          :data-failure-kind="terminals.resumeFailures.get(session.id)?.kind"
        >
          {{ t.sessionDialogs.resume.failed(terminals.resumeFailures.get(session.id)?.message ?? '') }}
        </p>
      </div>
    </template>
  </SessionListPage>
</template>

<style scoped>
.entry {
  padding: 8px 0;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 38px;
}

.title {
  flex: 1;
  min-width: 0;
  /* Ohne seitlichen Abstand: Der Text steht an der Kante der Überschrift (F18). */
  padding: 6px 0;
  overflow-wrap: anywhere;
}

@container (max-width: 370px) {
  .row {
    flex-wrap: wrap;
    justify-content: flex-start;
  }

  .title {
    flex-basis: 100%;
  }
}

/* Die Meldung von `claude` hat eigene Zeilen. */
.failure {
  margin: 6px 0 0;
  padding: 8px 10px;
  color: var(--red);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  white-space: pre-wrap;
}
</style>
