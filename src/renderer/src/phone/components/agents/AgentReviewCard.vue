<script setup lang="ts">
/** Diese Fassung der Rolle hat noch niemand freigegeben: was an ihr anders ist und der Text ihrer Vorlage. */
import { computed } from 'vue'
import type { AgentReview } from '../../../../../shared/agent-editing'
import { useRemoteText } from '../../composables/use-remote-text'
import AskCard from '../chat/AskCard.vue'

const props = defineProps<{ review: AgentReview }>()
const t = useRemoteText()
const changed = computed(() => props.review.changed.map((part) => t.value.agents.part[part]).join(', '))
</script>

<template>
  <AskCard :label="t.agents.unapproved">
    <template #title>{{ t.agents.unapproved }}</template>
    <p v-if="changed">{{ t.agents.changed }}: {{ changed }}</p>
    <details v-if="review.template">
      <summary>{{ t.agents.template }}</summary>
      <pre>{{ review.template }}</pre>
    </details>
  </AskCard>
</template>

<style scoped>
p {
  margin: 4px 0 0;
}

summary {
  display: list-item;
  min-height: 44px;
  line-height: 44px;
}

pre {
  max-height: 40dvh;
  margin: 0;
  overflow: auto;
  font: var(--text-m) / 1.5 var(--mono);
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
</style>
