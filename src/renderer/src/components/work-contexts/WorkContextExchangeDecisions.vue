<script setup lang="ts">
/** Die Teile eines Abgleichs als Liste, alle zugleich (M15, Ticket 68; D44). */
import type { Direction } from '../../../../shared/work-contexts/exchange-compare'
import type { CompareRow } from '../../../../shared/work-contexts/exchange-import'
import WorkContextExchangeDecision from './WorkContextExchangeDecision.vue'

defineProps<{ items: readonly CompareRow[]; direction: Direction }>()
</script>

<template>
  <ul v-if="items.length" class="exchange-decisions">
    <WorkContextExchangeDecision v-for="item in items" :key="item.key" :item="item" :direction="direction" />
  </ul>
</template>

<style scoped>
.exchange-decisions {
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
