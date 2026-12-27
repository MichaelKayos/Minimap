<script setup lang="ts">
/**
 * Die Zahlen einer Kostenzeile wie im Klick-Dummy (kosten/06): Betrag, darunter rechts
 * „Tokens · % des Ordners“ und ein neutraler Balken für den Anteil.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { formatShare, formatTokens, type CostAmount } from '../../costs/format'
import CostAmountText from './CostAmount.vue'
import CostBar from './CostBar.vue'

const props = defineProps<{
  amount: CostAmount
  tokens: number
  /** Der Anteil zwischen 0 und 1 (`moneyShare`). */
  share: number
  /** Woran der Anteil gemessen wird. */
  shareOf: 'folder' | 'epic' | 'feature'
}>()
const t = useMessages()
const shareWords = { folder: 'ofFolder', epic: 'ofEpic', feature: 'ofFeature' } as const
const sub = computed(() => {
  const words = t.value.costs
  const share = words.share[shareWords[props.shareOf]](formatShare(props.share))
  return `${formatTokens(props.tokens)} ${words.figures.tokens} · ${share}`
})
</script>

<template>
  <span class="cost-figures">
    <span class="line">
      <span class="amount"><CostAmountText :amount="amount" /></span>
      <span class="sub">{{ sub }}</span>
    </span>
    <CostBar :ratio="share" />
  </span>
</template>

<style scoped>
.cost-figures {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}

.line {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 12px;
}

.amount {
  font-weight: 600;
}

.sub {
  color: var(--muted);
  font-size: var(--text-s);
  text-align: right;
}
</style>
