<script setup lang="ts">
/** Der Diff eines PRs; fehlen seine Commits lokal, lassen sie sich holen (azure-devops/06, Entscheidung 32). */
import { computed } from 'vue'
import type { PrInspection } from '../../../../shared/pull-requests'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePullRequestsStore } from '../../stores/pull-requests'

defineProps<{ inspection: PrInspection }>()
const store = usePullRequestsStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
</script>
<template>
  <div v-if="inspection.diffMissing" class="pr-row">
    <span>{{ m.errors['no-diff'] }}</span>
    <button class="button" :disabled="store.fetching" @click="store.fetchCommits()">{{ m.fetchCommits }}</button>
  </div>
  <pre v-else>{{ inspection.diff || m.emptyDiff }}</pre>
</template>
