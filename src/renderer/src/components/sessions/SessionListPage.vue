<script setup lang="ts">
import { computed } from 'vue'
import type { Session } from '../../../../shared/session'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useMessages } from '../../composables/use-i18n'
import { listState } from '../../sessions/session-actions'
import { useSessionsStore } from '../../stores/sessions'
import AppIcon from '../frame/AppIcon.vue'
import ErrorDetails from '../frame/ErrorDetails.vue'
import LoadingNotice from '../frame/LoadingNotice.vue'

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
const t = useMessages()
const state = computed(() => listState(!!store.failure, props.sessions))
</script>

<template>
  <div class="session-list">
    <header>
      <button
        type="button"
        class="button quiet back"
        :title="shortcut.titled(t.sessionDialogs.lists.backToGrid, 'backToGrid')"
        @click="$emit('back')"
      >
        <AppIcon name="back" /> {{ t.sessionDialogs.lists.grid }}
      </button>
      <h1>{{ title }}</h1>
    </header>
    <div class="body">
      <div v-if="store.failure" class="notice" role="alert">
        {{ t.sessionDialogs.lists.loadFailed(store.failure.text) }}
        <ErrorDetails :error="store.failure" />
      </div>
      <LoadingNotice v-else-if="state === 'loading'" class="notice" :label="t.sessionDialogs.lists.loading" />
      <p v-else-if="state === 'empty'" class="notice">{{ empty }}</p>
      <ul v-else>
        <li v-for="session in sessions" :key="session.id">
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

/* „← Raster“ wie „← Features“ über dem Board: leise, bündig mit der Überschrift. */
.back {
  min-height: 28px;
  margin-left: -8px;
  padding: 0 8px;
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
</style>
