<script setup lang="ts">
import { prReference } from '../../../../shared/pr-platform'
import { openRequests } from '../../pull-requests/page'
import { computed } from 'vue'
import { usePrMessages } from '../../composables/use-pr-messages'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { usePullRequestsStore } from '../../stores/pull-requests'
import type { PullRequest } from '../../../../shared/pull-requests'
import PrSchedule from '../pull-requests/PrSchedule.vue'
const props = defineProps<{ pr: PullRequest }>()
const store = usePullRequestsStore()
const actions = useSidebarActions()
const t = usePrMessages()
const current = computed(() => store.items.find((p) => p.id === props.pr.id) ?? props.pr)
async function open() {
  if (await openRequests(actions)) store.open(current.value.id)
}
</script>
<template>
  <section>
    <div class="row">
      <button class="button quiet" @click="open">
        {{ t.workflow.features.workPackage.showPr }} · {{ current.title }}
      </button>
      <small
        >{{ current.platform ? prReference(current.platform) : t.pullRequests.unpublished }} · {{ current.branch }} →
        {{ current.base }}</small
      >
    </div>
    <PrSchedule :pr="current" />
  </section>
</template>
<style scoped>
.row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
small {
  color: var(--muted);
  font-size: var(--text-s);
}
button.button {
  white-space: normal;
  overflow-wrap: anywhere;
}
</style>
