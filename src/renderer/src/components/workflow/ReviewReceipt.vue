<script setup lang="ts">
import { computed } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import type { Receipt } from '../../stores/review-actions'
import { useMessages } from '../../composables/use-i18n'
import { formatTime } from '../../util/format'
import { commentLink } from '../../workflow/handoff-chat'
import ReturnChat from './ReturnChat.vue'
const props = defineProps<{ receipt: Receipt; ticket: Ticket }>()
const t = useMessages()
const words = computed(() => t.value.workflow.delivery)
const proposal = computed(() => (props.receipt.comment ? commentLink(props.receipt.comment) : undefined))
</script>
<template>
  <div class="decision-result" role="status">
    <strong>{{ receipt.kind === 'accept' ? words.accepted : words.returned }}</strong>
    <time>{{ formatTime(receipt.time) }}</time>
    <span>{{ receipt.stand }}</span>
    <span>{{ words.removed }}</span>
    <span v-if="receipt.kind === 'return'" class="rework-state">{{ words.session[receipt.session] }}</span>
    <span v-if="!receipt.handedOff">{{ words.handoffFailed }}</span>
    <details v-if="proposal">
      <summary>{{ words.task }}</summary>
      <p>{{ proposal.text }}</p>
      <ReturnChat v-if="proposal.id" :id="proposal.id" :ticket="ticket" />
    </details>
    <details v-if="receipt.kind === 'accept' && receipt.warnings.length">
      <summary>{{ words.openAtClose }}</summary>
      <ul>
        <li v-for="line in receipt.warnings" :key="line">{{ line }}</li>
      </ul>
    </details>
  </div>
</template>
<style scoped>
strong {
  color: var(--text);
}
p {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
}
</style>
