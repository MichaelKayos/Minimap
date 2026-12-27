<script setup lang="ts">
import { openRequests } from '../../pull-requests/page'
import { computed, watch } from 'vue'
import { usePluginStates } from '../../composables/use-plugin-states'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { active, matchesFilter } from '../../pull-requests/list'
import AppIcon from '../ui/AppIcon.vue'

const plugins = usePluginStates()
const enabled = computed(() => plugins.running.value.has('pull-requests'))
const store = usePullRequestsStore()
const actions = useSidebarActions()
const t = usePrMessages()
const count = computed(
  () => store.items.filter((pr) => active(pr) && matchesFilter(pr, 'review', store.snapshot?.login ?? null)).length
)
watch(
  enabled,
  (ready) => {
    if (ready && !store.loading) void store.load()
  },
  { immediate: true }
)

async function show() {
  if (!(await openRequests(actions))) return
  store.showList('')
  store.filter = 'review'
  store.includeClosed = false
}
</script>
<template>
  <button v-if="enabled && count" type="button" class="button quiet pr-queue" @click="show">
    <AppIcon name="branch" />{{ t.pullRequests.title }} · {{ t.pullRequests.filters.review }} ({{ count }})<AppIcon
      name="right"
    />
  </button>
</template>
<style scoped>
.pr-queue {
  margin-block: 4px 12px;
}
</style>
