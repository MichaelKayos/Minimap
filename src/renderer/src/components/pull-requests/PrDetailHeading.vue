<script setup lang="ts">
import { prStages, type PullRequest } from '../../../../shared/pull-requests'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { useWorkContextsStore } from '../../stores/work-contexts'
import { computed } from 'vue'
import { active, nameOf } from '../../pull-requests/list'
const props = defineProps<{ pr: PullRequest }>()
const store = usePullRequestsStore()
const contexts = useWorkContextsStore()
const actions = useSidebarActions()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const context = computed(() => contexts.contexts.find((c) => c.id === props.pr.contextId))
const busy = computed(() => store.saving || store.loading)
function stageChange(event: Event) {
  const el = event.target
  if (!(el instanceof HTMLSelectElement)) return
  const stage = prStages.find((s) => s === el.value)
  el.value = props.pr.stage ?? ''
  if (stage) void store.change({ kind: 'stage', id: props.pr.id, stage })
}
</script>
<template>
  <div class="pr-row">
    <h1 tabindex="-1">{{ nameOf(pr) }}</h1>
    <button
      class="button quiet"
      :aria-pressed="pr.favorite"
      :aria-label="m.favorite"
      :disabled="busy"
      @click="store.change({ kind: 'favorite', id: pr.id })"
    >
      {{ pr.favorite ? '★' : '☆' }}
    </button>
  </div>
  <div class="pr-row meta">
    <label v-if="active(pr)"
      >{{ m.stageLocal }}
      <select :value="pr.stage ?? ''" @change="stageChange" :disabled="busy">
        <option disabled value="">{{ m.unknown }}</option>
        <option v-for="s in prStages" :key="s" :value="s">{{ m.stages[s] }}</option>
      </select>
    </label>
    <span v-else>{{ pr.merged ? m.merged : m.closed }}</span>
    <code>{{ pr.branch ?? m.unknown }} → {{ pr.base ?? m.unknown }}</code>
    <span>{{ pr.assignees.join(', ') || m.unassigned }}</span>
    <span v-if="pr.platform">{{ m.platforms[pr.platform.kind] }} · {{ pr.platform.repository }}</span>
    <span v-else>{{ m.unpublished }}</span>
    <button v-if="context" class="button quiet" @click="actions.openWorkContext(context.id)">
      {{ context.title }}
    </button>
  </div>
</template>
<style scoped>
.meta {
  font-size: var(--text-s);
  margin: 12px 0;
}
</style>
