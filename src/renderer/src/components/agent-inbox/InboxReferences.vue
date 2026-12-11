<script setup lang="ts">
import type { Session } from '../../../../shared/session'
import { sessionTitle } from '../../../../shared/session-title'
import { useOpenSession } from '../../composables/use-sidebar-actions'
import { referenceKey, type InboxReference } from '../../agent-inbox/threads'
import { useInboxReferences } from '../../composables/use-inbox-references'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ entries: InboxReference[]; inline?: boolean; showKind?: boolean; session?: Session | undefined }>()
const t = useMessages()
const references = useInboxReferences()
const openSession = useOpenSession()
</script>

<template>
  <ul v-if="entries.length || session" class="references" :class="{ inline }" :aria-label="t.inbox.labels.links">
    <li v-for="reference in entries" :key="reference.kind + referenceKey(reference)">
      <button
        type="button"
        class="reference truncate"
        :title="references.label(reference)"
        @click="references.open(reference)"
      >
        {{ references.label(reference) }}
      </button>
      <span v-if="showKind" class="kind">{{ t.inbox.references[reference.kind] }}</span>
    </li>
    <li v-if="session">
      <button type="button" class="reference truncate" @click="openSession(session)">
        {{ sessionTitle(session, t.environment.common.untitled) }}
      </button>
    </li>
  </ul>
</template>

<style scoped>
.references,
li {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  min-width: 0;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.reference {
  min-width: 0;
  min-height: 24px;
  padding: 1px 8px;
  color: var(--muted);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  font: var(--text-s) var(--mono);
  cursor: pointer;
}

.reference:hover {
  color: var(--text);
  border-color: var(--line-hover);
}

.inline .reference {
  min-height: auto;
  border: 0;
  padding: 0;
  background: none;
  color: var(--accent);
}

.inline .reference:hover {
  text-decoration: underline;
}

.kind {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
