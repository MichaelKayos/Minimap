<script setup lang="ts">
import { computed, ref, onBeforeUnmount } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import type { Turn } from '../../../../shared/harness/turns'
import { useEvidence, useInvestigation } from '../../composables/use-investigation'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { isFullHash } from '../../../../shared/git/history'
import { nameOf } from '../../pull-requests/list'
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
const props = defineProps<{ turn: Turn; runId?: string | undefined }>()
const { contexts, events, requests, load } = useEvidence()
const { open, available } = useInvestigation()
const actions = useSidebarActions()
const partial = ref(false)
const loaded = ref(false)
const busy = ref(false)
let alive = true
onBeforeUnmount(() => {
  alive = false
})
const links = computed(() => {
  const facts = contexts.contexts
    .flatMap((ctx) => events.facts[ctx.id]?.facts ?? [])
    .filter((f) => f.session === props.turn.session && f.state !== 'discarded')
  const ids = new Set(facts.map((f) => f.contextId))
  const commits = facts.filter((f) => f.kind === 'commit' && f.source === 'minimap' && isFullHash(f.subject))
  const hashes = new Set(commits.map((f) => f.subject))
  const direct = new Set(commits.filter((f) => f.runId && f.runId === props.runId).map((f) => f.subject))
  const prs = requests.items.filter(
    (p) =>
      p.sessions?.includes(props.turn.session) ||
      (!!p.contextId && ids.has(p.contextId)) ||
      (!!p.platform && hashes.has(p.platform.head))
  )
  return { hashes: [...hashes], direct, prs, tickets: [...new Set(prs.flatMap((pr) => pr.tickets))] }
})
const empty = computed(() => !links.value.hashes.length && !links.value.prs.length)
async function read() {
  busy.value = true
  try {
    partial.value = await load(() => alive)
    loaded.value = true
  } catch {
    partial.value = true
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div class="links">
    <h3>{{ c.evidence }}</h3>
    <button class="button small" :disabled="busy" @click="read">{{ c.loadLinks }}</button>
    <p v-if="partial">{{ c.linksPartial }}</p>
    <p v-if="loaded" class="caption">{{ empty ? c.linksEmpty : c.linkNote }}</p>
    <div v-if="loaded" class="graph">
      <button
        v-for="hash in links.hashes"
        :key="hash"
        class="button small"
        :title="hash"
        :disabled="!available('gitControlCenter')"
        @click="open('gitControlCenter', hash)"
      >
        {{ links.direct.has(hash) ? c.turnCommit : c.confirmed }} · {{ hash.slice(0, 10) }}
      </button>
      <button
        v-for="pr in links.prs"
        :key="pr.id"
        class="button small"
        :disabled="!available('githubControlCenter')"
        @click="open('githubControlCenter', pr.id)"
      >
        {{ c.related }} · {{ nameOf(pr) }}
      </button>
      <button v-for="ticket in links.tickets" :key="ticket" class="button small" @click="actions.openTicket(ticket)">
        {{ ticket }}
      </button>
    </div>
  </div>
</template>
<style scoped>
.links {
  border-top: 1px solid var(--line);
  margin-top: 20px;
}
.graph {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  border-left: 2px solid var(--accent);
  padding-left: 12px;
}
button {
  white-space: normal;
  height: auto;
  max-width: 100%;
  overflow-wrap: anywhere;
}
</style>
