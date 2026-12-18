<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { ReviewContext } from '../../composables/use-review-actions'
import { manualCount } from '../../workflow/guide-points'
const props = defineProps<{ stand: string; context: ReviewContext; head: string | null | undefined }>()
const t = useMessages()
const manual = computed(() => manualCount(props.context.decision))
</script>
<template>
  <div class="stand">{{ t.workflow.delivery.stand }} · {{ stand }}</div>
  <p v-if="!head || 'reason' in context.changes.summary" role="status">{{ context.changes.label }}</p>
  <div v-if="manual" class="manual-count">{{ t.workflow.guide.manual(manual, context.decision.rows.length) }}</div>
</template>
<style scoped>
.stand {
  font-size: var(--text-m);
  color: var(--muted);
}

p {
  margin: 0;
  color: var(--red);
}
</style>
