<script setup lang="ts">
import { computed } from 'vue'
import { externalRequest } from '../../../../shared/workflows/external'
import type { WorkflowNode } from '../../../../shared/workflows/model'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ node?: WorkflowNode | undefined }>()
const t = useMessages()
const labels = computed(() => t.value.workflows.service)
const request = computed(() => props.node && externalRequest(props.node))
</script>
<template>
  <section class="outgoing" :aria-label="labels.outgoing">
    <template v-if="request">
      <strong>{{ request.mode === 'pull' ? labels.pull : labels.outgoing }}</strong>
      <span>{{ request.method }} · {{ request.target }}</span>
      <strong v-if="request.compensates" class="warning">{{ labels.undoExternal }} · {{ request.compensates }}</strong>
      <pre tabindex="0">{{ request.body || labels.empty }}</pre>
    </template>
    <span v-else class="error">{{ labels.invalidExternal }}</span>
  </section>
</template>
<style scoped>
.outgoing {
  display: grid;
  min-width: 0;
  gap: 6px;
  margin-block: 8px;
  overflow-wrap: anywhere;
}
span {
  color: var(--muted);
}
.warning {
  color: var(--amber);
}
pre {
  margin: 0;
  padding: 10px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  font: var(--text-m)/1.5 var(--mono);
  max-height: 12rem;
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
