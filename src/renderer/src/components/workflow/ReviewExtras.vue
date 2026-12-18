<script setup lang="ts">
import ReviewHistory from './ReviewHistory.vue'
import { computed } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import type { TicketChanges } from '../../composables/use-ticket-changes'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ ticket: Ticket; progress: TicketChanges['progress'] }>()
const emit = defineEmits<{ changes: [] }>()
const t = useMessages()
const words = computed(() => t.value.workflow.review)
const plan = computed(() => t.value.workflow.ticket.plan)
const planned = computed(() => props.ticket.criteria.flatMap(({ label, plan }) => (plan ? [{ label, ...plan }] : [])))
</script>
<template>
  <details v-if="planned.length">
    <summary>{{ words.plan }} · {{ planned.length }}</summary>
    <p v-for="(item, i) in planned" :key="i">
      <strong>{{ item.label }}</strong> · {{ plan.depths[item.kind] }} · {{ plan.sources[item.reference.kind] }}
      <code v-if="item.reference.kind === 'workflow'">{{ item.reference.id }}@{{ item.reference.version }}</code>
      <br />{{ item.expectation }}
    </p>
  </details>
  <details v-if="progress.ready && progress.total">
    <summary>{{ words.files }} · {{ words.fileProgress(progress.accepted, progress.total) }}</summary>
    <button class="button quiet" type="button" @click="emit('changes')">
      {{ progress.position ? words.last : words.inspectChanges }}
    </button>
  </details>
  <ReviewHistory />
</template>
<style scoped>
details {
  margin-top: 16px;
}
button {
  margin-top: 8px;
  white-space: normal;
}
</style>
