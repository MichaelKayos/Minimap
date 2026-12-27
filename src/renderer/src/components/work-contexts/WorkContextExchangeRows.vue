<script setup lang="ts">
/**
 * Je geändertem Teil der Austauschfassung Name, Änderung, Datei und neue Fassung (M15, Ticket 67). Die
 * technische Kennung steht eingeklappt; ein nicht mehr freigegebener Teil zeigt keinen Inhalt.
 */
import { computed } from 'vue'
import type { ExchangeRow } from '../../../../shared/work-contexts/exchange'
import { useMessages } from '../../composables/use-i18n'
import { rowName } from '../../work-contexts/exchange'

const props = defineProps<{ rows: readonly ExchangeRow[] }>()

const t = useMessages()
const words = computed(() => t.value.workContextExchange)
const changed = computed(() => props.rows.filter((row) => row.change !== 'same'))
const textOf = (lines: readonly string[] | undefined) => lines?.join('\n') ?? ''
</script>

<template>
  <ul class="exchange-rows">
    <li v-for="row in changed" :key="row.part + row.id" :data-change="row.change">
      <div class="head">
        <b>{{ rowName(row, words) }}</b>
        <span class="muted">{{ words.changes[row.change] }}</span>
      </div>
      <details v-if="row.id">
        <summary>{{ words.technicalId }}</summary>
        <code>{{ row.id }}</code>
      </details>
      <p v-if="row.change === 'removed'" class="muted">{{ words.hidden }}</p>
      <pre v-if="row.before" class="box" :aria-label="words.file">{{ textOf(row.before) }}</pre>
      <pre v-if="row.after" class="box" :aria-label="words.next">{{ textOf(row.after) }}</pre>
    </li>
  </ul>
</template>

<style scoped>
.exchange-rows {
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.head {
  display: flex;
  gap: 8px;
}
.muted,
code {
  color: var(--muted);
  font-size: var(--text-s);
}
p {
  margin: 0;
}
.box {
  margin: 0;
  max-height: 12em;
  overflow: auto;
  white-space: pre-wrap;
}
</style>
