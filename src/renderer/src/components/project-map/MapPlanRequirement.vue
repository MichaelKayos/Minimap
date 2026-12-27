<script setup lang="ts">
// Eine Anforderung (projektkarte/09): sie selbst führt zum Plan, jedes Ticket mit seinen belegten Kriterien zu seiner Datei.
import { criteriaWord, requirementWords } from '../../project-map/plan'
import type { RequirementRow } from '../../../../shared/project-map'
import type { MapTexts } from '../../../../shared/i18n/de/project-map'

defineProps<{ row: RequirementRow; texts: MapTexts['plan'] }>()
const emit = defineEmits<{ plan: []; ticket: [path: string] }>()
</script>

<template>
  <li data-requirement>
    <button type="button" class="text-button line" @click="emit('plan')">
      <span>{{ row.id }}</span>
      <component :is="row.dropped ? 's' : 'span'" class="name">{{ row.text }}</component>
      <span class="word">{{ requirementWords(row, texts).join(' · ') }}</span>
    </button>
    <button
      v-for="ticket in row.tickets"
      :key="ticket.path"
      type="button"
      class="text-button line ticket"
      @click="emit('ticket', ticket.path)"
    >
      <span class="name">#{{ ticket.number }} {{ ticket.title }}</span>
      <span class="word">{{ criteriaWord(ticket, texts) }}</span>
    </button>
  </li>
</template>

<style scoped>
.line {
  flex-wrap: wrap;
  gap: 0 8px;
  width: 100%;
  padding: 4px 0;
}

.ticket {
  padding-inline-start: 24px;
}

.name {
  flex: 1;
  min-width: 120px;
  overflow-wrap: anywhere;
}

.word {
  color: var(--muted);
  font-size: var(--text-m);
}
</style>
