<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { changedElements } from '../../../../shared/workflows/portable'
import { comparison } from '../../workflows/library'
import type { WorkflowDefinition } from '../../../../shared/workflows/model'
const props = defineProps<{ source: WorkflowDefinition; target: WorkflowDefinition; external?: boolean }>()
const t = useMessages()
const labels = computed(() => t.value.workflows.library)
const before = computed(() => comparison(props.source))
const after = computed(() => comparison(props.target))
const sections = ['settings', 'inputs', 'outputs', 'nodes', 'rights', 'rules', 'requirements', 'flows'] as const
const changes = computed(() => changedElements(props.source, props.target).join(' · ') || labels.value.noChanges)
</script>
<template>
  <div class="comparison">
    <div class="columns">
      <strong
        >{{ external ? labels.local : labels.source }} · {{ source.name }} ·
        {{ source.version || labels.draft }}</strong
      >
      <strong
        >{{ external ? labels.external : labels.target }} · {{ target.name }} ·
        {{ target.version || labels.draft }}</strong
      >
    </div>
    <p>{{ labels.changes }} · {{ changes }}</p>
    <details v-for="key in sections" :key="key" :open="before[key] !== after[key]">
      <summary>{{ labels[key] }} <small v-if="before[key] === after[key]"> · {{ labels.unchanged }}</small></summary>
      <div class="columns">
        <pre>{{ before[key] || '—' }}</pre>
        <pre>{{ after[key] || '—' }}</pre>
      </div>
    </details>
  </div>
</template>
<style scoped>
.comparison {
  min-width: 0;
}
.columns {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  overflow-wrap: anywhere;
}
summary {
  padding: 10px 0;
  cursor: pointer;
  font-weight: 600;
}
pre {
  margin: 0;
  padding: 10px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  font: var(--text-m)/1.5 var(--mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
@media (max-width: 520px) {
  .columns {
    gap: 4px;
  }
  pre {
    padding: 4px;
  }
}
</style>
