<script setup lang="ts">
import { appShortcut as shortcut } from '../app/shortcut'
import { useSessionsStore } from '../stores/sessions'
import { useMessages } from '../i18n'
import { titleOf } from '../status'
import AppIcon from './AppIcon.vue'
import ErrorDetails from './ErrorDetails.vue'

/** Die Namen der archivierten Sessions der Umgebung. */
defineEmits<{ back: [] }>()

const store = useSessionsStore()
const t = useMessages()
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
      <p v-else-if="!store.archived" class="notice" role="status">{{ t.sessionDialogs.lists.loading }}</p>
      <p v-else-if="!store.archived.length" class="notice">{{ t.sessionDialogs.lists.noArchived }}</p>
      <ul v-else>
        <li v-for="session in store.archived" :key="session.id">{{ titleOf(session) }}</li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.archive {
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
  display: flex;
  align-items: center;
  min-height: 54px;
  padding: 8px 6px;
  border-bottom: 1px solid var(--line);
  font-weight: 630;
  overflow-wrap: anywhere;
}
</style>
