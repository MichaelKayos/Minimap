<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ReviewBug } from '../../../../shared/workflow/review-bug'
import { columnOf } from '../../../../shared/workflow/board'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useMessages } from '../../composables/use-i18n'
import BacklogSection from './BacklogSection.vue'
defineProps<{ bugs: ReviewBug[] }>()
const state = useWorkflowStateStore()
const nav = useWorkflowNavigationStore()
const t = useMessages()
const words = computed(() => t.value.workflow.reviewBug)
const open = ref(true)
</script>
<template>
  <BacklogSection
    id="reported-bugs"
    :title="words.reported"
    :count="bugs.length"
    :open="open"
    :attention="{ needsYou: 0, running: 0 }"
    @toggle="open = !open"
  >
    <ul v-if="open">
      <li v-for="bug in bugs" :key="bug.ticket.path">
        <button type="button" class="bug-row" @click="nav.openTicket(bug.ticket.path)">
          <span
            >{{ bug.ticket.feature }} #{{ bug.ticket.number }} · {{ bug.ticket.title
            }}<small>{{ bug.origin.pointTitle }} · {{ bug.origin.revision.split(':')[0]?.slice(0, 8) }}</small></span
          >
          <strong v-if="state.config">{{ state.columnTitle(columnOf(bug.ticket, state.config)) }}</strong>
        </button>
      </li>
    </ul>
  </BacklogSection>
</template>
<style scoped>
ul {
  list-style: none;
  padding: 0;
  margin: 0 0 16px;
}
.bug-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
  width: 100%;
  text-align: left;
  background: none;
  border: 0;
  border-bottom: 1px solid var(--line);
  font: inherit;
  color: var(--text);
  padding: 10px 8px;
  cursor: pointer;
}
.bug-row:hover {
  background: var(--hover);
}
button {
  overflow-wrap: anywhere;
  white-space: normal;
  text-align: left;
}
small {
  display: block;
  color: var(--muted);
  margin-top: 4px;
}
</style>
