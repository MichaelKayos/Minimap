<script setup lang="ts">
/**
 * Ein Betrag der Kostenseiten (kosten/06, 07). Tokens ohne Preis stehen als leises Wort daneben
 * („+ unbekannt“, „Preis unbekannt“), nie als 0,00 $. Hinter der Zahl hören Screenreader die
 * Grundlage („geschätzt“, „gemeldet“); `basis: null`, wenn sie schon sichtbar daneben steht.
 */
import { computed } from 'vue'
import { amountParts, basisLabel, type AmountBasis, type CostAmount } from '../../costs/format'

const props = withDefaults(defineProps<{ amount: CostAmount; basis?: AmountBasis | null }>(), { basis: 'estimated' })
const parts = computed(() => amountParts(props.amount))
const spoken = computed(() => (props.basis ? ` ${basisLabel(props.basis)}` : ''))
</script>

<template>
  <span class="cost-amount">
    <template v-if="parts.money">
      {{ parts.money }}<span v-if="spoken" class="visually-hidden">{{ spoken }}</span>
    </template>
    <!-- Ein Leerzeichen für den Text, den man hört; sichtbar trennt der Abstand der Flexbox. -->
    <template v-if="parts.money && parts.unknown">{{ ' ' }}</template>
    <span v-if="parts.unknown" class="unknown">{{ parts.unknown }}</span>
  </span>
</template>

<style scoped>
.cost-amount {
  display: inline-flex;
  align-items: baseline;
  gap: 0.3em;
  white-space: nowrap;
}

.unknown {
  color: var(--muted);
  font-weight: 400;
}
</style>
