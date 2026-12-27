<script setup lang="ts">
/**
 * Ein Verweis auf eine Kostenseite (kosten/07): ein Knopf, der wie ein Link aussieht und die
 * Seite des Umfangs zeigt (Feature, Ticket, Session, Epic, „Ohne Ticket“). Die Seite kommt in
 * den Verlauf; Alt+Links und der Zurück-Link führen wieder her.
 */
import type { CostScope } from '../../frame/pages'
import { useViewStore } from '../../stores/view'

const props = defineProps<{ scope: CostScope }>()
defineSlots<{ default?(): unknown }>()
const view = useViewStore()
</script>

<template>
  <button
    type="button"
    class="cost-link"
    :data-cost-scope="props.scope.kind"
    @click="view.navigate({ type: 'costs', scope: props.scope })"
  >
    <slot />
  </button>
</template>

<style scoped>
.cost-link {
  padding: 0;
  color: inherit;
  font: inherit;
  font-weight: 600;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
  overflow-wrap: break-word;
}

.cost-link:hover {
  text-decoration: underline;
}
</style>
