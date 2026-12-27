<script setup lang="ts">
/** Eine Reihe Werkzeug-Aufrufe: zu wie heute, aufgeklappt mit dem Ziel jedes Aufrufs. */
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { toolSummary, type ReadingRow } from '@src/renderer/src/sessions/reading'
import { targetsOf } from './daten'

defineProps<{ row: Extract<ReadingRow, { kind: 'tools' }> }>()
const t = useMessages()
</script>

<template>
  <details class="tools">
    <summary>
      <AppIcon name="right" /><b>{{ t.files.reading.tools(row.count) }}</b
      ><span>{{ toolSummary(row.tools) }}</span>
    </summary>
    <ul>
      <template v-for="tool in row.tools" :key="tool.name">
        <li v-for="target in targetsOf(tool.name, tool.count)" :key="target">
          <span>{{ tool.name }}</span
          ><code>{{ target }}</code>
        </li>
      </template>
    </ul>
  </details>
</template>

<style scoped>
.tools {
  margin-left: calc(var(--reading-gutter) - 22px);
  color: var(--muted);
  font-size: var(--text-s);
}

summary {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 28px;
  list-style: none;
  border-radius: var(--radius-s);
  cursor: pointer;
}

summary:hover {
  color: var(--text);
}

.ui-icon {
  flex: none;
  width: 14px;
  height: 14px;
}

[open] .ui-icon {
  transform: rotate(90deg);
}

ul {
  margin: 0 0 8px;
  padding: 0 0 0 22px;
  list-style: none;
}

li {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr);
  padding: 2px 0;
}

code {
  color: var(--text);
  font-family: var(--mono);
  overflow-wrap: anywhere;
}

@container (max-width: 560px) {
  .tools {
    margin-left: 0;
  }
}
</style>
