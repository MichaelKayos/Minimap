<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import type { Runbook } from '../../composables/use-runbook'

import { computed, nextTick, useTemplateRef } from 'vue'
import type { RunbookStep } from '../../../../shared/workflow/runbook'
import type { TicketNotes } from '../../composables/use-ticket-notes'
import RunbookStepDetails from './RunbookStepDetails.vue'
const props = defineProps<{ model: Runbook; notes?: TicketNotes | undefined }>()
const emit = defineEmits<{ edit: [step: RunbookStep] }>()
const list = useTemplateRef('list')
const t = useMessages()
const words = computed(() => t.value.workflow.runbook)

async function move(id: string, direction: number) {
  const rows = props.model.visible
  const next = rows[rows.findIndex((row) => row.step.id === id) + direction]
  if (!next) return
  props.model.choose(next.step.id)
  await nextTick()
  list.value?.querySelector<HTMLButtonElement>('[aria-current=step]')?.focus()
}
</script>
<template>
  <ol ref="list" v-if="model.visible.length" :style="{ '--steps': model.visible.length }">
    <li v-for="{ step, index } in model.visible" :key="step.id">
      <button
        type="button"
        class="run-step"
        :aria-current="model.selected === step ? 'step' : undefined"
        :aria-label="[words.step(index + 1), words.states[step.status], words.types[step.type], step.name].join(' · ')"
        @click="model.choose(step.id)"
        @keydown.down.prevent="move(step.id, 1)"
        @keydown.up.prevent="move(step.id, -1)"
      >
        <span>{{ index + 1 }}</span><span :class="step.status">{{ words.states[step.status] }}</span>
        <span class="name">{{ step.name }}<code v-if="step.command" class="truncate">{{ step.command }}</code></span>
        <small>{{ [words.types[step.type], step.reference].filter(Boolean).join(' · ') }}</small>
      </button>
      <RunbookStepDetails
        v-if="model.selected === step"
        :model="model"
        :notes="notes"
        :step="step"
        :index="index"
        @edit="emit('edit', $event)"
      />
    </li>
  </ol>
  <p v-else-if="model.steps.length">
    {{ words.none }} <button type="button" class="button quiet" @click="model.reset()">{{ words.reset }}</button>
  </p>
  <p v-else>{{ words.empty }}</p>
</template>
<style scoped>
.run-step[aria-current] {
  background: var(--accent-bg);
  color: var(--text);
}
ol {
  padding: 0;
  list-style: none;
  margin: 0;
}
.run-step {
  display: grid;
  grid-template-columns: 2ch 10ch minmax(0, 1fr) minmax(0, 20%);
  align-items: baseline;
  gap: 8px;
  width: 100%;
  text-align: left;
  background: none;
  border: 0;
  border-bottom: 1px solid var(--line);
  font: inherit;
  color: var(--muted);
  padding: 10px 6px;
  cursor: pointer;
}
.run-step:hover {
  background: var(--hover);
}
.name {
  min-width: 0;
  color: var(--text);
}
.done {
  color: var(--green);
}
.blocked {
  color: var(--red);
}

@container (min-width:740px) {
  ol {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-template-rows: repeat(var(--steps), auto);
    column-gap: 18px;
    align-items: start;
  }
  li {
    display: contents;
  }
  .run-step {
    grid-column: 1;
  }
  .step-details {
    grid-column: 2;
    grid-row: 1/-1;
  }
}
</style>
