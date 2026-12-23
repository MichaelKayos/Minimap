<script setup lang="ts">
import { usePullRequestsStore } from '../../stores/pull-requests'
import PrChecks from './PrChecks.vue'
import { computed } from 'vue'
import { usePrMessages } from '../../composables/use-pr-messages'
const store = usePullRequestsStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const inspection = computed(() => store.inspection)
defineProps<{ mode: string }>()
</script>
<template>
  <details v-if="mode === 'code' && inspection">
    <summary>{{ m.changes }}</summary>
    <pre>{{ inspection.diff || m.emptyDiff }}</pre>
  </details>
  <PrChecks :checks="inspection?.workflows ?? []" />
  <details open>
    <summary>{{ m.checks }}</summary>
    <p v-if="!inspection?.checks.length">{{ m.emptyChecks }}</p>
    <p v-for="(check, i) in inspection?.checks" :key="i">{{ check }}</p>
  </details>
</template>
