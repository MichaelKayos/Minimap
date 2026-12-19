<script setup lang="ts">
/**
 * Eine Kostenzeile wie in der Feature-Liste (kosten/06, Variante A): links Titel, Zusatz,
 * Ordner und leise die Kennzahlen aus kosten/12, rechts Betrag, „Tokens · % des Ordners“ und
 * ein neutraler Balken. Mit `scope` ist die ganze Zeile ein Knopf zur Kostenseite dieses
 * Umfangs (kosten/07), sonst nur Text (die Summe eines Epics in der Gruppierung).
 */
import type { CostRow } from '../../costs/overview'
import type { CostScope } from '../../frame/pages'
import { useViewStore } from '../../stores/view'
import CostRowFigures from './CostRowFigures.vue'

withDefaults(
  defineProps<{
    row: Pick<CostRow, 'title' | 'total' | 'share'>
    detail?: string | undefined
    path?: string | undefined
    metrics?: string | undefined
    scope?: CostScope | undefined
    shareOf?: 'folder' | 'epic' | 'feature'
  }>(),
  { detail: undefined, path: undefined, metrics: undefined, scope: undefined, shareOf: 'folder' }
)
const view = useViewStore()
</script>

<template>
  <component
    :is="scope ? 'button' : 'div'"
    :type="scope ? 'button' : undefined"
    class="cost-row"
    :class="{ link: scope }"
    :data-cost-scope="scope?.kind"
    @click="scope && view.navigate({ type: 'costs', scope })"
  >
    <span class="label">
      <strong>{{ row.title }}</strong>
      <span v-if="detail" class="detail">{{ detail }}</span>
      <code v-if="path" class="path">{{ path }}</code>
      <span v-if="metrics" class="metrics">{{ metrics }}</span>
    </span>
    <CostRowFigures
      :amount="row.total.amount"
      :tokens="row.total.money.tokens"
      :share="row.share"
      :share-of="shareOf"
    />
  </component>
</template>

<style scoped>
.cost-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(220px, 34%, 340px);
  align-items: center;
  gap: 12px 16px;
  padding: 12px 16px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.cost-row.link {
  width: 100%;
  color: inherit;
  font: inherit;
  text-align: left;
  background: none;
  cursor: pointer;
}

.cost-row.link:hover {
  background: var(--hover);
}

.label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

strong {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.detail {
  color: var(--muted);
  font-size: var(--text-m);
}

.path {
  color: var(--hidden);
  font-family: var(--mono);
  font-size: var(--text-s);
}

.metrics {
  color: var(--muted);
  font-size: var(--text-s);
}

@container (max-width: 560px) {
  .cost-row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
