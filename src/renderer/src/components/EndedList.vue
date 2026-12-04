<script setup lang="ts">
import { appShortcut as shortcut } from '../app/shortcut'
import { onUnmounted } from 'vue'
import { useSessionsStore } from '../stores/sessions'
import { useTerminalsStore } from '../stores/terminals'
import { useMessages } from '../i18n'
import { titleOf } from '../status'
import AppIcon from './AppIcon.vue'
import ErrorDetails from './ErrorDetails.vue'
import RenameButton from './RenameButton.vue'
import ResumeButton from './ResumeButton.vue'

/** Die beendeten Sessions der Umgebung, jede mit „Fortsetzen“. */
defineEmits<{ back: [] }>()

const store = useSessionsStore()
const t = useMessages()
const terminals = useTerminalsStore()

// Wer die Liste verlässt, verwirft die Meldungen eines gescheiterten Fortsetzens.
onUnmounted(() => {
  for (const { id } of store.ended ?? []) terminals.resumeFailures.delete(id)
})
</script>

<template>
  <div class="ended">
    <header>
      <button type="button" class="button quiet back" :title="shortcut.titled(t.sessionDialogs.lists.backToGrid, 'backToGrid')" @click="$emit('back')">
        <AppIcon name="back" /> {{ t.sessionDialogs.lists.grid }}
      </button>
      <h1>{{ t.sessionDialogs.lists.ended }}</h1>
    </header>
    <div class="body">
      <div v-if="store.failure" class="notice" role="alert">
        {{ t.sessionDialogs.lists.loadFailed(store.failure.text) }}
        <ErrorDetails :error="store.failure" />
      </div>
      <p v-else-if="!store.ended" class="notice" role="status">{{ t.sessionDialogs.lists.loading }}</p>
      <p v-else-if="!store.ended.length" class="notice">{{ t.sessionDialogs.lists.noEnded }}</p>
      <ul v-else>
        <li v-for="session in store.ended" :key="session.id">
          <div class="row">
            <button type="button" class="title" @click="terminals.openSession(session)">
              {{ titleOf(session) }}
            </button>
            <RenameButton :session="session" />
            <ResumeButton :session="session" />
          </div>
          <p v-if="terminals.resumeFailures.get(session.id)" class="failure" role="alert">
            {{ t.sessionDialogs.resume.failed(terminals.resumeFailures.get(session.id) ?? '') }}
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
  width: min(100%, 1480px);
  margin-inline: auto;
}

header {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 24px clamp(14px, 3.2vw, 48px) 0;
}

h1 {
  margin: 0;
  font-size: 29px;
  line-height: 1.2;
  letter-spacing: -0.035em;
}

.body {
  flex: 1;
  min-height: 0;
  padding: 17px clamp(14px, 3.2vw, 48px);
  overflow: auto;
}

.notice {
  margin: 0;
  color: var(--muted);
  overflow-wrap: anywhere;
}

ul {
  margin: 0;
  padding: 0;
  border-top: 1px solid var(--line);
  list-style: none;
}

li {
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
  overflow-wrap: anywhere;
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
  padding: 6px;
  font: inherit;
  font-weight: 630;
  color: inherit;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
  overflow-wrap: anywhere;
}

.title:hover {
  color: var(--accent);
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
  border-radius: 7px;
  white-space: pre-wrap;
}
</style>
