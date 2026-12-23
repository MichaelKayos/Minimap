<script setup lang="ts">
/**
 * Die Entscheidungen an einem Ticket oder Feature im Board (agent-driven-interactions/19, Q44): je Entscheidung
 * ihr Name mit Statuswort; ein Klick öffnet sie in der Großansicht. Automatische und von Hand verknüpfte stehen
 * gleich; die Art steht im Kopf des Rahmens. Ohne Entscheidung nichts.
 */
import type { LinkedItem } from '../../interactions/board-links'
import { useMessages } from '../../composables/use-i18n'
import { showDecision } from '../../composables/use-decision-open'
import AppIcon from '../ui/AppIcon.vue'
import InteractionStatus from './InteractionStatus.vue'

defineProps<{ linked: readonly LinkedItem[] }>()
const t = useMessages()
</script>

<template>
  <span v-if="linked.length > 0" class="linked-decisions" role="group" :aria-label="t.interactions.links.atBoard">
    <button
      v-for="{ item, source } in linked"
      :key="item.interactionId"
      type="button"
      class="button quiet small linked-decision"
      :data-interaction="item.interactionId"
      :data-source="source"
      @click.stop="showDecision(item.interactionId)"
    >
      <AppIcon name="chat" class="small" />
      <span class="linked-name truncate">{{ t.interactions.questionName(item.title, item.question.text) }}</span>
      <InteractionStatus :item="item" />
    </button>
  </span>
</template>

<style scoped>
.linked-decisions {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
  min-width: 0;
}

.linked-decision {
  gap: 5px;
  max-width: 100%;
}

.linked-name {
  max-width: 24ch;
}
</style>
