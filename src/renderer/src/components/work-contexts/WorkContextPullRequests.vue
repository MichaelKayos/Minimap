<script setup lang="ts">
import { nameOf } from '../../pull-requests/list'
import { requestClient } from '../../pull-requests/client'
import { openRequests } from '../../pull-requests/page'
import { computed, ref, onMounted, watch } from 'vue'
import { api } from '../../app/api'
import { usePrMessages } from '../../composables/use-pr-messages'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { usePrDraftsStore } from '../../stores/pr-drafts'
import { usePullRequestsStore } from '../../stores/pull-requests'
import PrComposer from '../pull-requests/PrComposer.vue'
import WorkContextSessions from './WorkContextSessions.vue'
const props = defineProps<{ id: string; locked: boolean }>()
const messages = usePrMessages()
const words = computed(() => messages.value.workContexts.prDraft)
const actions = useSidebarActions()
const prs = usePullRequestsStore()
const drafts = usePrDraftsStore()
const related = computed(() => prs.items.filter((pr) => pr.contextId === props.id))
const active = computed(() => related.value.filter((pr) => !pr.closed && !pr.merged && pr.worktree))
const selection = computed({
  get() {
    const id = drafts.selected.get(props.id)
    if (id === 'new' || id === 'plan' || active.value.some((p) => p.id === id)) return id
    return active.value[0]?.id ?? 'new'
  },
  set(id: string) {
    drafts.selected.set(props.id, id)
  }
})
const current = computed(() => active.value.find((item) => item.id === selection.value))
const changes = ref('')
let generation = 0
watch(
  current,
  async (pr) => {
    const before = ++generation
    changes.value = ''
    if (!pr) return
    changes.value = words.value.loading
    try {
      const reply = await requestClient(api).inspect({ id: pr.id, local: true })
      if (generation !== before) return
      if ('reason' in reply) changes.value = messages.value.pullRequests.errors[reply.reason]
      else
        changes.value = [reply.value.dirty ? words.value.dirty : '', reply.value.diff || words.value.noChanges]
          .filter(Boolean)
          .join('\n')
    } catch {
      if (generation === before) changes.value = words.value.unavailable
    }
  },
  { immediate: true }
)
function open(id?: string) {
  if (id) prs.open(id)
  else prs.showList(props.id)
  void openRequests(actions)
}
onMounted(() => void prs.load())
</script>

<template>
  <section class="pr-home">
    <template v-if="!locked && prs.snapshot">
      <label class="row"
        >{{ words.target }}
        <select v-model="selection">
          <option v-for="p in active" :key="p.id" :value="p.id">{{ p.title }} · {{ p.branch }}</option>
          <option value="new">{{ messages.pullRequests.newPr }}</option>
          <option value="plan">{{ words.planning }}</option>
        </select></label
      >
      <PrComposer inline :context-id="id" :pr="current" :planning="selection === 'plan'" @created="prs.load()" />
    </template>
    <WorkContextSessions :id="id" :heading="words.history" />
    <header class="row">
      <h3>{{ messages.pullRequests.title }}</h3>
      <button class="button small" @click="open()">{{ words.all }}</button>
      <button v-if="!locked" class="button small" @click="selection = 'new'">{{ messages.pullRequests.newPr }}</button>
    </header>
    <p v-if="prs.problem" role="status">{{ messages.pullRequests.errors[prs.problem] }}</p>
    <p v-else-if="!related.length">{{ prs.loading ? words.loading : words.empty }}</p>
    <div v-for="p in related" :key="p.id" class="row">
      <button
        class="button quiet"
        :aria-pressed="p.favorite"
        :aria-label="messages.pullRequests.favorite + ' · ' + p.title"
        @click="prs.change({ kind: 'favorite', id: p.id })"
      >
        {{ p.favorite ? '★' : '☆' }}
      </button>
      <button class="button quiet link" @click="open(p.id)">
        {{ nameOf(p) }}
      </button>
      <small>{{ p.branch }}</small>
    </div>
    <details v-if="current">
      <summary>{{ words.changes }} · {{ current.branch }}</summary>
      <pre>{{ changes }}</pre>
    </details>
  </section>
</template>
<style scoped>
.pr-home {
  display: grid;
  min-width: 0;
  gap: 8px;
  overflow-wrap: anywhere;
}
.row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
select {
  max-width: 100%;
}
h3 {
  margin: 0 auto 0 0;
  font-size: var(--text-base);
}
summary {
  cursor: pointer;
}
.link {
  white-space: normal;
  text-align: left;
}
pre {
  white-space: pre-wrap;
  max-height: 300px;
  overflow: auto;
}
small,
p {
  color: var(--muted);
}
</style>
