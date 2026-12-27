<script setup lang="ts">
/**
 * Die Summe einer Kostenseite (kosten/06, 07) mit ihrer sichtbaren Einordnung: die Werte
 * (`figures`, sonst die der Summe aus `sumFigures`) und darunter, worauf der Betrag beruht.
 * „Preis eintragen“ öffnet den Preisdialog aus kosten/08 mit dem Modell.
 */
import { computed } from 'vue'
import type { CostTotal } from '../../costs/cost-totals'
import type { CostFigure } from '../../costs/figures'
import { basisFlags, sumFigures } from '../../costs/summary'
import { useCostsStore } from '../../stores/costs'
import { useDialogsStore } from '../../stores/dialogs'
import CostBasis from './CostBasis.vue'
import CostSumLine from './CostSumLine.vue'

const props = defineProps<{ total: CostTotal; figures?: readonly CostFigure[] | undefined }>()
const store = useCostsStore()
const dialogs = useDialogsStore()

const shown = computed(() => props.figures ?? sumFigures(props.total))
const basis = computed(() => (store.data ? basisFlags(props.total, store.data) : {}))
</script>

<template>
  <CostSumLine :figures="shown">
    <CostBasis :flags="basis" @enter-price="(model: string) => dialogs.show({ kind: 'cost-prices', model })" />
  </CostSumLine>
</template>
