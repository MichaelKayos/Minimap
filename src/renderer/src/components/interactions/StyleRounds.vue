<script setup lang="ts">
/**
 * Die bisherigen Stände der Stilauswahl (agent-driven-interactions/48): nummeriert aus weiteren Varianten und
 * Wiederherstellungen, mit Herkunft; „Wiederherstellen“ ergibt einen neuen Stand, nichts wird gesendet.
 */
import { computed } from 'vue'
import type { StyleDirection } from '../../../../shared/interactions/quick/style'
import { useMessages } from '../../composables/use-i18n'
import { valueWord, type StyleRound } from '../../interactions/style-view'

const props = defineProps<{
  rounds: readonly StyleRound[]
  directions: readonly StyleDirection[]
  disabled?: boolean
}>()
const emit = defineEmits<{ restore: [n: number] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.styleChecks)
const labelOf = (id: string) => props.directions.find((direction) => direction.id === id)?.label ?? id
/** Je Stand die Zeile als Wörter: Richtung, Farbwelt und Dichte, Herkunft und ob er der aktuelle ist. */
const rows = computed(() => {
  const latest = props.rounds.at(-1)?.n
  const value = (property: 'palette' | 'density', round: StyleRound) =>
    valueWord(t.value.interactions, property, round[property])
  return props.rounds.map((round) => ({
    n: round.n,
    title: words.value.round(round.n, labelOf(round.directionId)),
    values: `${value('palette', round)} · ${value('density', round)}`,
    restored: round.restoredFrom === undefined ? undefined : words.value.restoredFrom(round.restoredFrom),
    current: round.n === latest
  }))
})
</script>

<template>
  <div class="rounds" data-test="style-rounds">
    <span class="label">{{ words.rounds }}</span>
    <ol class="list">
      <li v-for="row in rows" :key="row.n" class="round" :data-test="`style-round-${row.n}`">
        <span dir="auto">{{ row.title }}</span>
        <span class="muted">{{ row.values }}</span>
        <span v-if="row.restored" class="muted">{{ row.restored }}</span>
        <span v-if="row.current" class="muted">{{ words.current }}</span>
        <button
          v-else
          type="button"
          class="button quiet"
          :aria-label="words.restoreName(row.n)"
          :disabled="disabled"
          data-test="style-restore"
          @click="emit('restore', row.n)"
        >
          {{ words.restore }}
        </button>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.rounds {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.label {
  font-weight: 600;
}
.list {
  display: grid;
  gap: 2px;
  margin: 0;
  padding-left: 20px;
}
.round {
  overflow-wrap: anywhere;
}
.round > :not(:first-child) {
  margin-left: 8px;
}
.muted {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
