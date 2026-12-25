<script setup lang="ts">
import PrReviewSummary from './PrReviewSummary.vue'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { passed } from '../../../../shared/pr-checks'
import { computed } from 'vue'
import { usePrMessages } from '../../composables/use-pr-messages'
import type { PullRequest, PrInspection } from '../../../../shared/pull-requests'
const store = usePullRequestsStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const busy = computed(() => store.saving || store.loading)
const props = defineProps<{ pr: PullRequest; inspection: PrInspection }>()
const approved = computed(() => props.pr.approval === props.inspection.head + ':' + props.inspection.base)
const unavailable = computed(
  () =>
    busy.value ||
    props.pr.notes.some((n) => !n.resolved) ||
    props.inspection.dirty ||
    !!props.inspection.diffMissing ||
    !!props.inspection.incomplete ||
    (props.pr.platform !== null && !props.inspection.checksPassed) ||
    !!props.pr.blockers.length ||
    !passed(props.inspection.workflows ?? [])
)
</script>
<template>
  <PrReviewSummary :pr="pr" :inspection="inspection" />
  <p v-if="inspection.incomplete" class="pr-warning">{{ m.incompleteDiff }}</p>
  <button
    v-if="!approved"
    class="button primary"
    :disabled="unavailable"
    @click="store.change({ kind: 'approve', id: pr.id, head: inspection.head, base: inspection.base })"
  >
    {{ m.approve }}
  </button>
</template>
