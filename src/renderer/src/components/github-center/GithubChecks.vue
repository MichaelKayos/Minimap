<script setup lang="ts">
import { computed } from 'vue'
import type { PrInspection } from '../../../../shared/pull-requests'
import { checksResult } from '../../pull-requests/list'
import PrPlatformChecks from '../pull-requests/PrPlatformChecks.vue'
import { useGithubMessages } from '../../composables/use-github-messages'
const props = defineProps<{ inspection: PrInspection }>()
const messages = useGithubMessages()
const result = computed(() => checksResult(props.inspection))
</script>
<template>
  <details v-if="result && inspection.checks.length" class="checks">
    <summary>{{ messages.pullRequests[result] }}</summary>
    <PrPlatformChecks :checks="inspection.checks" />
  </details>
</template>
<style scoped>
.checks {
  margin-bottom: 14px;
  border-bottom: 1px solid var(--line);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}
.checks summary {
  font-weight: 600;
}
</style>
