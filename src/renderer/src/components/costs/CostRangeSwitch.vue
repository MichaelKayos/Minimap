<script setup lang="ts">
/**
 * Die Wahl des Zeitraums im Kopf einer Kostenseite (kosten/06, 07): 7 Tage, 30 Tage, Alles.
 * Die Knöpfe bleiben beim Wechsel dieselben, darum bleibt der Fokus auf dem gedrückten.
 */
import { useMessages } from '../../composables/use-i18n'
import { COST_RANGES, rangeChoice, type CostRange } from '../../costs/range'

const range = defineModel<CostRange>({ required: true })
const t = useMessages()
</script>

<template>
  <div class="segmented cost-range" role="group" :aria-label="t.costs.range.label">
    <button
      v-for="choice in COST_RANGES"
      :key="choice"
      type="button"
      :aria-pressed="choice === range"
      @click="range = choice"
    >
      {{ rangeChoice(choice) }}
    </button>
  </div>
</template>

<style scoped>
.cost-range button {
  min-height: 28px;
  padding: 0 10px;
}
</style>
