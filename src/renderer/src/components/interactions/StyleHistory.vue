<script setup lang="ts">
/**
 * Abweichungen und bisherige Stände der Stilauswahl (agent-driven-interactions/48): was der gezeigte Stand gegenüber
 * seiner Grundrichtung ändert, mit den betroffenen Flächen der Beispieldaten, und die nummerierten Stände aus
 * weiteren Varianten und Wiederherstellungen. „Wiederherstellen“ ergibt einen neuen Stand mit Herkunft; nichts wird
 * gesendet.
 */
import { computed } from 'vue'
import type { StyleDirection, StyleLook } from '../../../../shared/interactions/quick/style'
import { affectedAreas, styleChanges } from '../../../../shared/interactions/quick/style-rules'
import { useMessages } from '../../composables/use-i18n'
import { valueWord, type StyleRound } from '../../interactions/style-view'
import StyleRounds from './StyleRounds.vue'

const props = defineProps<{
  base: StyleDirection | undefined
  look: StyleLook
  rounds: readonly StyleRound[]
  directions: readonly StyleDirection[]
  disabled?: boolean
}>()
const emit = defineEmits<{ restore: [n: number] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.styleChecks)
const style = computed(() => t.value.interactions.style)

const changes = computed(() => (props.base ? styleChanges(props.base, props.look) : []))
const rows = computed(() =>
  changes.value.map((change) =>
    words.value.change(
      style.value.properties[change.property],
      valueWord(t.value.interactions, change.property, change.from),
      valueWord(t.value.interactions, change.property, change.to)
    )
  )
)
const areas = computed(() => affectedAreas(changes.value).map((area) => style.value.targets[area]))
</script>

<template>
  <section v-if="base" class="style-history" data-test="style-history">
    <div class="changes" data-test="style-changes">
      <span class="label" dir="auto">{{ words.changes(base.label) }}</span>
      <ul v-if="rows.length" class="list">
        <li v-for="row in rows" :key="row" data-test="style-change">{{ row }}</li>
      </ul>
      <span v-else class="muted">{{ words.unchanged }}</span>
      <span v-if="areas.length" class="muted" data-test="style-areas">{{ words.areas(areas) }}</span>
    </div>
    <StyleRounds
      v-if="rounds.length"
      :rounds="rounds"
      :directions="directions"
      :disabled="disabled"
      @restore="(n) => emit('restore', n)"
    />
  </section>
</template>

<style scoped>
.style-history {
  display: grid;
  gap: 8px;
  min-width: 0;
}
.changes {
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
.muted {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
