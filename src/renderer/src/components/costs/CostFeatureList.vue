<script setup lang="ts">
/**
 * Die Features der Übersicht „Kosten“ (kosten/06): Zeilen nach Betrag, auf Wunsch nach Epic
 * gruppiert mit einer Summe je Epic (jede Session einmal) und „Ohne Epic“; „Ohne Ticket“
 * steht abgesetzt darunter. Bei jeder Summe leise die Kennzahlen aus kosten/12. Jede Zeile führt
 * zu ihrer Kostenseite (kosten/07): Feature, Epic, „Ohne Ticket“.
 */
import { useMessages } from '../../composables/use-i18n'
import type { CostRow, EpicGroup, FeatureRow } from '../../costs/overview'
import { metricsText } from '../../costs/summary'
import CostRowItem from './CostRowItem.vue'
import './cost-page.css'

defineProps<{
  features: readonly FeatureRow[]
  epics: readonly EpicGroup[]
  withoutTicket?: CostRow | undefined
}>()
const grouped = defineModel<boolean>('grouped', { required: true })
const t = useMessages()
</script>

<template>
  <section class="cost-section cost-features" aria-labelledby="cost-features-title">
    <div class="cost-section-head">
      <h2 id="cost-features-title">{{ t.costs.sections.features }}</h2>
      <span class="muted">{{ t.costs.sections.featuresNote }}</span>
      <button
        type="button"
        class="button quiet group-toggle"
        :aria-pressed="grouped"
        data-cost-group-epics
        @click="grouped = !grouped"
      >
        {{ t.costs.page.groupByEpic }}
      </button>
    </div>
    <div v-if="grouped" class="groups">
      <section v-for="epic in epics" :key="epic.id ?? ''" class="epic" :aria-label="epic.title">
        <CostRowItem
          class="epic-sum"
          :row="epic"
          :scope="epic.id ? { kind: 'epic', id: epic.id } : undefined"
          :detail="t.costs.page.epicSessions(epic.total.sum.sessions)"
          :metrics="metricsText(epic.total.sum.metrics)"
        />
        <div class="rows nested">
          <CostRowItem
            v-for="feature in epic.features"
            :key="feature.id"
            :row="feature"
            :scope="{ kind: 'feature', id: feature.id }"
            :detail="t.costs.page.tickets(feature.tickets)"
            :path="feature.path"
            :metrics="metricsText(feature.total.sum.metrics)"
          />
        </div>
      </section>
    </div>
    <div v-else class="rows">
      <CostRowItem
        v-for="feature in features"
        :key="feature.id"
        :row="feature"
        :scope="{ kind: 'feature', id: feature.id }"
        :detail="t.costs.page.tickets(feature.tickets)"
        :path="feature.path"
        :metrics="metricsText(feature.total.sum.metrics)"
      />
    </div>
    <div v-if="withoutTicket" class="rows apart">
      <CostRowItem
        :row="withoutTicket"
        :scope="{ kind: 'without-ticket' }"
        :detail="t.costs.page.withoutTicket(withoutTicket.total.sum.sessions)"
        :metrics="metricsText(withoutTicket.total.sum.metrics)"
      />
    </div>
  </section>
</template>

<style scoped>
.group-toggle {
  margin-left: auto;
}

/* Gedrückt wie ein Segment (buttons.css), damit man sieht, dass gruppiert ist. */
.group-toggle[aria-pressed='true'] {
  color: var(--text);
  background: var(--selected);
  border-color: var(--line-accent);
}

@media (forced-colors: active) {
  .group-toggle[aria-pressed='true'] {
    color: Highlight;
    border-color: Highlight;
  }
}

.rows,
.groups {
  display: grid;
  gap: 8px;
}

.groups {
  gap: 16px;
}

.epic-sum {
  background: var(--inset);
}

.nested {
  margin-top: 8px;
  padding-left: 16px;
  border-left: 1px solid var(--line);
}

.apart {
  margin-top: 18px;
}
</style>
