<script setup lang="ts">
/** „Warum?“ am Profil eines Minimap-Agenten (agents-actors-and-personas/71): sein letzter Beschluss, Schritt für Schritt. */
import { computed } from 'vue'
import type { AgentOverview } from '../../../../shared/contract/minimap-agents'
import { whyLines } from '../../agent-inbox/agent-why'
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'

const props = defineProps<{ why: AgentOverview['why'] }>()
const t = useInboxProfileMessages()
const words = computed(() => t.value.inboxProfile.minimapAgent)
const lines = computed(() => whyLines(props.why, words.value))
</script>
<template>
  <details v-if="lines.length" class="agent-why" data-agent-why>
    <summary>{{ words.why }}</summary>
    <ol>
      <li v-for="(line, index) in lines" :key="index">{{ line }}</li>
    </ol>
  </details>
</template>
<style scoped>
.agent-why {
  margin-block-start: 12px;
}
ol {
  margin: 6px 0 0;
  padding-inline-start: 20px;
  color: var(--muted);
}
</style>
