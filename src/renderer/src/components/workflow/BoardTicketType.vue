<script setup lang="ts">
/**
 * Der Typ eines Tickets, ein Bug in Rot. `mark`: die Bug-Marke vor dem Titel
 * in der Liste, die nur erscheint, wenn die Spalte Typ fehlt.
 */
import { computed } from 'vue'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ type: string; mark?: boolean }>()
const board = useWorkflowStateStore()
const bug = computed(() => props.type === 'bug')
const classes = computed(() => (props.mark ? 'bug-mark' : ['kind', { bug: bug.value }]))
</script>

<template>
  <span :class="classes"><AppIcon v-if="bug" name="bug" />{{ board.typeName(type) }}</span>
</template>

<style scoped>
.kind {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--muted);
  white-space: nowrap;
}

.kind .ui-icon,
.bug-mark .ui-icon {
  width: 12px;
  height: 12px;
}

.kind.bug,
.bug-mark {
  padding: 0 6px;
  color: var(--red);
  font-weight: 600;
  background: var(--red-bg);
  border: 1px solid var(--red-line);
  border-radius: var(--radius-s);
}
</style>
