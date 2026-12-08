<script setup lang="ts">
import { computed } from 'vue'
import { appShortcut as shortcut } from '../app/shortcut'
import { listState } from '../session-actions'
import { useSessionsStore } from '../stores/sessions'
import { useTerminalsStore } from '../stores/terminals'
import { formatTime, formatWhen } from '../format'
import { useNow } from '../now'
import { useMessages } from '../i18n'
import { titleOf } from '../status'
import AppIcon from './AppIcon.vue'
import ErrorDetails from './ErrorDetails.vue'
import LoadingNotice from './LoadingNotice.vue'

/** Die archivierten Sessions der Umgebung. Ein Eintrag öffnet die Leseansicht (U13). */
defineEmits<{ back: [] }>()

const store = useSessionsStore()
const terminals = useTerminalsStore()
const t = useMessages()
const now = useNow()
const state = computed(() => listState(!!store.failure, store.archived))
</script>

<template>
  <div class="archive">
    <header>
      <button type="button" class="button quiet back" :title="shortcut.titled(t.sessionDialogs.lists.backToGrid, 'backToGrid')" @click="$emit('back')">
        <AppIcon name="back" /> {{ t.sessionDialogs.lists.grid }}
      </button>
      <h1>{{ t.sessionDialogs.lists.archive }}</h1>
    </header>
    <div class="body">
      <div v-if="store.failure" class="notice" role="alert">
        {{ t.sessionDialogs.lists.loadFailed(store.failure.text) }}
        <ErrorDetails :error="store.failure" />
      </div>
      <LoadingNotice v-else-if="state === 'loading'" class="notice" :label="t.sessionDialogs.lists.loading" />
      <p v-else-if="state === 'empty'" class="notice">{{ t.sessionDialogs.lists.noArchived }}</p>
      <ul v-else>
        <li v-for="session in store.archived" :key="session.id">
          <!-- Wie in „Beendet“: wann zuletzt, und eine Zeile der letzten Nachricht (U13). -->
          <button type="button" class="title" :title="t.sessionDialogs.lists.openReading" @click="terminals.openSession(session)">
            <span class="text">
              <span class="name">{{ titleOf(session) }}</span>
              <span class="meta">
                <!-- Relativ wie auf der Kachel, genau im Tooltip (F16). -->
                <time :datetime="new Date(session.lastActivity).toISOString()" :title="formatTime(session.lastActivity)">{{ formatWhen(session.lastActivity, now) }}</time>
                <span v-if="session.lastMessage" class="last-message">{{ session.lastMessage }}</span>
              </span>
            </span>
            <!-- Ein Klick öffnet die Leseansicht: der Pfeil sagt es (F19). -->
            <svg class="row-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4" /></svg>
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.archive {
  display: flex;
  flex-direction: column;
  min-height: 0;
  /* Dieselbe Kante wie „Sessions“ im Raster (app-rahmen/21, F17). */
  --list-padding: clamp(22px, 3.2cqw, 48px);
}

header {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 24px var(--list-padding) 0;
}

h1 {
  margin: 0;
  font-size: var(--text-display);
  line-height: 1.2;
  letter-spacing: -0.035em;
}

.body {
  flex: 1;
  min-height: 0;
  padding: 17px var(--list-padding);
  overflow: auto;
  scrollbar-gutter: stable;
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
  border-bottom: 1px solid var(--line);
  overflow-wrap: anywhere;
}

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

.title:hover .name {
  color: var(--accent);
}

.text {
  display: flex;
  flex-direction: column;
  min-width: 0;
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

.meta {
  display: flex;
  gap: 10px;
  max-width: 100%;
  min-width: 0;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 400;
}

time {
  flex: none;
}

.last-message {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
