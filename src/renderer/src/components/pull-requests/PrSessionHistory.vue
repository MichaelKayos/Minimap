<script setup lang="ts">
import { computed, ref } from 'vue'
import type { PullRequest } from '../../../../shared/pull-requests'
import { usePrDraftsStore } from '../../stores/pr-drafts'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { useSessionsStore } from '../../stores/sessions'
import { useRightSidebarStore } from '../../stores/right-sidebar'
import { useMessages } from '../../composables/use-i18n'
import { titleOf } from '../../sessions/status'
import { providerName, providerOf } from '../../sessions/session-identity'
const props = defineProps<{ pr: PullRequest }>()
const messages = useMessages()
const words = computed(() => messages.value.workContexts.prDraft)
const drafts = usePrDraftsStore()
const store = usePullRequestsStore()
const sidebar = useRightSidebarStore()
const sessions = useSessionsStore()
const related = computed(() =>
  store.items.filter(
    (p) => p.id !== props.pr.id && p.contextId === props.pr.contextId && p.worktree && !p.closed && !p.merged
  )
)
const rows = computed(() =>
  (sessions.sessions ?? [])
    .filter((s) => props.pr.sessions?.includes(s.id))
    .sort((a, b) => b.lastActivity - a.lastActivity)
)
const target = ref('')
const summary = ref('')
function transfer() {
  const destination = related.value.find((p) => p.id === target.value)
  if (!destination || !summary.value.trim()) return
  const draft = drafts.get('pr:' + destination.id)
  if (draft.busy || draft.submitted) return
  draft.prompt = [draft.prompt, props.pr.title + ' → ' + destination.title, summary.value.trim()]
    .filter(Boolean)
    .join('\n\n')
  store.open(destination.id)
}
</script>
<template>
  <section>
    <h3>{{ words.history }}</h3>
    <ul v-if="rows.length">
      <li v-for="session in rows" :key="session.id">
        <button type="button" class="button quiet" @click="sidebar.showSession(session)">
          {{ titleOf(session) }} · {{ providerName(providerOf(session), messages.providerSettings) }}
        </button>
      </li>
    </ul>
    <p v-else>{{ words.noSessions }}</p>
    <details v-if="pr.contextId && related.length">
      <summary>{{ words.transfer }}</summary>
      <label
        >{{ words.target }}
        <select v-model="target">
          <option disabled value="">{{ words.target }}</option>
          <option v-for="p in related" :key="p.id" :value="p.id">{{ p.title }}</option>
        </select></label
      >
      <textarea v-model="summary" :aria-label="words.summary" :placeholder="words.summary" rows="3" />
      <button class="button" type="button" :disabled="!target || !summary.trim()" @click="transfer">
        {{ words.prepare }}
      </button>
    </details>
  </section>
</template>
<style scoped>
summary {
  cursor: pointer;
}
textarea {
  width: 100%;
  margin: 8px 0;
}
ul {
  list-style: none;
  padding: 0;
}
button.button {
  white-space: normal;
  text-align: left;
  overflow-wrap: anywhere;
}
</style>
