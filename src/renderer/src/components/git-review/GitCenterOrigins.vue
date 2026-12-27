<script setup lang="ts">
import { computed, ref, onBeforeUnmount } from 'vue'
import { useEvidence, useInvestigation } from '../../composables/use-investigation'
import { useSessionsStore } from '../../stores/sessions'
import { useRepositoryState } from '../../composables/use-repository-state'
import { useRightSidebarStore } from '../../stores/right-sidebar'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import { usePluginStates } from '../../composables/use-plugin-states'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { nameOf } from '../../pull-requests/list'
import { titleOf } from '../../sessions/status'
import { providerName, providerOf } from '../../sessions/session-identity'
import { provenance, fileSessions } from '../../git-bar/center-health'
const props = defineProps<{ hash: string; file?: string | undefined }>()
const messages = useGitCenterMessages()
const c = computed(() => messages.value.gitCenter)
const timeline = computed(() => (navigation.available('harnessDetails') ? props.file : undefined))
const attribution = computed(() => (props.hash ? c.value.unattributed : props.file))
const { load: readEvidence, contexts, events, requests } = useEvidence()
const navigation = useInvestigation()
const sessions = useSessionsStore()
const { worktrees } = useRepositoryState()
const sidebar = useRightSidebarStore()
const actions = useSidebarActions()
const { running } = usePluginStates()
const busy = ref(false)
const partial = ref(false)
const available = computed(() => running.value.has('pull-requests'))
const facts = computed(() => contexts.contexts.flatMap((ctx) => events.facts[ctx.id]?.facts ?? []))
const links = computed(() =>
  provenance(props.hash, facts.value, available.value ? requests.items : [], worktrees.value)
)
const sections = computed(() =>
  [
    { label: c.value.recorded, ids: links.value.sessions },
    { label: c.value.contextOnly, ids: links.value.related },
    { label: c.value.fileEvidence + ' · ' + props.file, ids: fileSessions(props.file, facts.value) }
  ].filter((section) => section.ids.length)
)
const traces = computed(() =>
  navigation.available('harnessDetails') ? [...new Set(sections.value.flatMap((s) => s.ids))] : []
)
const known = computed(() => new Map((sessions.sessions ?? []).map((session) => [String(session.id), session])))
function sessionName(id: string) {
  const session = known.value.get(id)
  return session
    ? [titleOf(session), providerName(providerOf(session), messages.value.providerSettings)].join(' · ')
    : id
}
function showSession(id: string) {
  const session = known.value.get(id)
  if (session) sidebar.showSession(session)
}
let alive = true
onBeforeUnmount(() => {
  alive = false
})
async function load(event: Event) {
  if (busy.value || !(event.target instanceof HTMLDetailsElement) || !event.target.open) return
  busy.value = true
  try {
    partial.value = await readEvidence(() => alive)
  } catch {
    partial.value = true
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <details class="origins" @toggle="load">
    <summary>{{ c.provenance }}</summary>
    <button v-if="timeline" class="row" @click="navigation.open('harnessDetails', timeline, 'file')">
      {{ c.fileTimeline }}
    </button>
    <p v-if="busy" role="status">{{ messages.gitBar.loading }}</p>
    <p v-else-if="!links.sessions.length">{{ attribution }}</p>
    <p v-if="partial">{{ c.partialEvidence }}</p>
    <template v-for="section in sections" :key="section.label">
      <small>{{ section.label }}</small>
      <button v-for="id in section.ids" :key="id" class="row" :disabled="!known.has(id)" @click="showSession(id)">
        {{ sessionName(id) }}
      </button>
    </template>
    <button class="row" v-for="session in traces" :key="session" @click="navigation.open('harnessDetails', session)">
      {{ c.traceSession }} · {{ sessionName(session) }}
    </button>
    <button class="row" v-for="id in links.contexts" :key="id" @click="actions.openWorkContext(id)">
      {{ contexts.contexts.find((ctx) => ctx.id === id)?.title ?? id }}
    </button>
    <div v-for="pr in links.linked" :key="pr.id">
      <button
        class="row"
        :disabled="!navigation.available('githubControlCenter')"
        @click="navigation.open('githubControlCenter', pr.id)"
      >
        {{ nameOf(pr) }}
      </button>
      <button v-for="path in pr.tickets" :key="path" class="row" @click="actions.openTicket(path)">{{ path }}</button>
    </div>
    <small v-for="tree in links.trees" :key="tree.path">{{ c.trees }} · {{ tree.path }}</small>
  </details>
</template>
<style scoped>
.origins {
  padding: 0 12px 6px;
  overflow-wrap: anywhere;
}
.origins summary,
.origins .row {
  padding: 6px 0;
}
.origins p {
  margin: 4px 0;
  color: var(--muted);
}
</style>
