<script setup lang="ts">
import { computed } from 'vue'
import type { Session } from '../../../../shared/session'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useMessages } from '../../composables/use-i18n'
import { listState } from '../../sessions/session-actions'
import { useSessionsStore } from '../../stores/sessions'
import AppIcon from '../ui/AppIcon.vue'
import ErrorDetails from '../ui/ErrorDetails.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import SessionFilters from './SessionFilters.vue'
import { useSessionFilters } from '../../stores/session-filters'
import { sortedSessions } from '../../sessions/session-identity'
import NativeHistoryNotice from './NativeHistoryNotice.vue'

/**
 * Die Seite einer Liste von Sessions, gemeinsam für „Archiv“ und „Beendet“: Kopf
 * mit dem Weg zurück zum Raster, Meldungen beim Laden und die Liste. Den Eintrag
 * je Session gibt der Aufrufer im Slot, den Text darin `SessionListLabel`.
 */
const props = defineProps<{
  title: string
  /** `undefined`, solange die Sessions laden. */
  sessions: Session[] | undefined
  /** Was dasteht, wenn die Liste leer ist. */
  empty: string
}>()
defineEmits<{ back: [] }>()
defineSlots<{ default(props: { session: Session }): unknown }>()

const store = useSessionsStore()
const filters = useSessionFilters()
const rows = computed(() =>
  sortedSessions((props.sessions ?? []).filter(filters.acceptsIdentity), filters.group, (row) => row)
)
const t = useMessages()
const state = computed(() => listState(!!store.failure && !props.sessions?.length, props.sessions))
</script>

<template>
  <div class="session-list">
    <header>
      <button
        type="button"
        class="button quiet back back-link"
        :title="shortcut.titled(t.sessionDialogs.lists.backToGrid, 'go-backToGrid')"
        @click="$emit('back')"
      >
        <AppIcon name="back" /> {{ t.sessionDialogs.lists.grid }}
      </button>
      <h1 class="page-title">{{ title }}</h1>
      <SessionFilters grouping />
    </header>
    <div class="body">
      <NativeHistoryNotice />
      <div v-if="store.failure" class="notice" role="alert">
        {{ t.sessionDialogs.lists.loadFailed(store.failure.text) }}
        <ErrorDetails :error="store.failure" />
      </div>
      <LoadingNotice v-if="state === 'loading'" class="notice" :label="t.sessionDialogs.lists.loading" />
      <p v-else-if="state === 'empty'" class="notice">{{ empty }}</p>
      <p v-else-if="!rows.length" class="notice">{{ t.sessionFilters.noMatches }}</p>
      <ul v-else>
        <li v-for="session in rows" :key="session.id">
          <slot :session="session" />
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.session-list {
  display: flex;
  flex-direction: column;
  min-height: 0;
  /* Dieselbe Kante wie „Sessions“ im Raster (app-rahmen/21, F17). */
  --list-padding: var(--page-inline);
}

header {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: var(--page-top-back) var(--list-padding) 0;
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
</style>
