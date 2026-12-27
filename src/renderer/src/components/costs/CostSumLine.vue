<script setup lang="ts">
/**
 * Die Summenzeile einer Kostenseite (kosten/06, 07): Betrag, Tokens, Laufzeit und Kennzahlen
 * gleich laut nebeneinander; darunter (Slot) die sichtbare Einordnung, etwa `CostBasis`.
 */
import type { CostFigure } from '../../costs/figures'
import CostAmountText from './CostAmount.vue'

defineProps<{ figures: readonly CostFigure[] }>()
defineSlots<{ default?(): unknown }>()
</script>

<template>
  <div class="cost-sum">
    <p class="figures">
      <span v-for="figure in figures" :key="`${figure.label}:${figure.value}`" class="figure">
        <strong v-if="figure.amount || figure.value"
          ><CostAmountText v-if="figure.amount" :amount="figure.amount" :basis="null" /><template v-else>{{
            figure.value
          }}</template></strong
        >
        <!-- Leerzeichen für den Text, den man hört; sichtbar trennt der Abstand der Flexbox. -->
        <template v-if="figure.label">{{ figure.value ? ' ' : '' }}<span>{{ figure.label }}</span></template>
        <template v-if="figure.note">{{ ' ' }}<span class="note">{{ figure.note }}</span></template>
      </span>
    </p>
    <slot />
  </div>
</template>

<style scoped>
.cost-sum {
  padding: 14px 0 16px;
  margin-bottom: 20px;
  border-top: 1px solid var(--line);
}

.figures {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 24px;
  margin: 0;
}

.figure {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  color: var(--muted);
  font-size: var(--text-m);
}

.figure strong {
  color: var(--text);
  font-size: var(--text-l);
  font-weight: 700;
}

.note {
  font-size: var(--text-s);
}
</style>
