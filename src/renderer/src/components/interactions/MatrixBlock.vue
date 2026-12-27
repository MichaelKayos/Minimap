<script setup lang="ts">
/**
 * Der Baustein `matrix` im App-Rahmen (agent-driven-interactions/44, Q89): Gewichte, berechnete Rangfolge und
 * persönliche Wahl. Alles ist nur lokale Auswahl je Blatt; gesendet wird über die Aktionen des Rahmens, erst mit
 * einer Wahl und mindestens einem positiven Gewicht.
 */
import { computed } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { matrixLeavesOf } from '../../interactions/matrix-view'
import { useInteractionsStore } from '../../stores/interactions'
import MatrixField from './MatrixField.vue'
import WeightsField from './WeightsField.vue'

/** `locked`: Eine Aktion läuft oder ein anderes Fenster zeigt die Frage. */
const props = defineProps<{ item: FrameItem; locked?: boolean }>()

const store = useInteractionsStore()
const disabled = computed(() => props.locked || props.item.state !== 'pending')
const leaves = computed(() => matrixLeavesOf(props.item.compose ?? []))

const pick = (leafId: string, value: string | string[]) => void store.select(props.item, { leafId, value })
</script>

<template>
  <div v-if="leaves" class="matrix-block" data-test="block-matrix">
    <WeightsField
      :leaf="leaves.weights"
      :values="item.values"
      :disabled="disabled"
      @pick="pick(leaves.weights.id, $event)"
    />
    <MatrixField :leaves="leaves" :values="item.values" :disabled="disabled" @pick="pick(leaves.matrix.id, $event)" />
  </div>
</template>

<style scoped>
.matrix-block {
  display: grid;
  gap: 16px;
  min-width: 0;
}
</style>
