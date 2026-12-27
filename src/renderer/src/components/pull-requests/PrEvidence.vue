<script setup lang="ts">
import { usePullRequestsStore } from '../../stores/pull-requests'
import { checksResult } from '../../pull-requests/list'
import PrDiff from './PrDiff.vue'
import PrPlatformChecks from './PrPlatformChecks.vue'
import PrChecks from './PrChecks.vue'
import { computed } from 'vue'
import { usePrMessages } from '../../composables/use-pr-messages'
const store = usePullRequestsStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const inspection = computed(() => store.inspection)
const result = computed(() => inspection.value && checksResult(inspection.value))
defineProps<{ mode: string }>()
</script>
<template>
  <details v-if="mode === 'code' && inspection">
    <summary>{{ m.changes }}</summary>
    <PrDiff :inspection="inspection" />
  </details>
  <PrChecks :checks="inspection?.workflows ?? []" />
  <details open>
    <summary>{{ m.checks }}</summary>
    <p v-if="!inspection?.checks.length">{{ m[result ?? 'emptyChecks'] }}</p>
    <PrPlatformChecks v-else :checks="inspection.checks" />
  </details>
</template>
