<script setup lang="ts">
/**
 * Der Inhalt der Kostenseite einer Session (kosten/07): die Summenzeile mit gemeldetem und geschätztem Betrag,
 * Beginn, Ende, Laufzeit und Modellzeit, ihre Hinweise, die Tabellen nach Modell, Art der Tokens, Provider und
 * Effort, alle Kennzahlen aus kosten/12, der Verlauf über ihre Tage und darunter die Sessions, die sie gestartet
 * hat, mit eigener Summe.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { sessionFigures, type SessionPage } from '../../costs/session-page'
import { useCostsStore } from '../../stores/costs'
import CostDayHistory from './CostDayHistory.vue'
import CostSessionMetrics from './CostSessionMetrics.vue'
import CostSessionTable from './CostSessionTable.vue'
import CostSessionTables from './CostSessionTables.vue'
import CostSum from './CostSum.vue'
import './cost-page.css'

const props = defineProps<{ page: SessionPage }>()
/** Der gewählte Tag im Verlauf; ihn hält die Seite, damit er einen leeren Zeitraum übersteht. */
const selectedDay = defineModel<string | null>('selectedDay', { required: true })
const store = useCostsStore()
const t = useMessages()

const figures = computed(() => sessionFigures(props.page))
</script>

<template>
  <CostSum :total="page.total" :figures="figures" />
  <p v-if="page.notes.length" class="cost-notes session-notes">
    <span v-for="note in page.notes" :key="note.key" class="cost-note" :data-cost-note="note.key">
      {{ note.text }}
    </span>
  </p>
  <CostSessionTables :tables="page.tables" />
  <CostSessionMetrics :metrics="page.total.sum.metrics" />
  <section class="cost-section" :aria-label="t.costs.history.title">
    <div class="cost-section-head"><h2>{{ t.costs.history.title }}</h2></div>
    <CostDayHistory v-model:selected="selectedDay" :days="page.days" :range="store.range" />
  </section>
  <section v-if="page.startedTotal" class="cost-section" aria-labelledby="cost-started-title">
    <div class="cost-section-head">
      <h2 id="cost-started-title">{{ t.costs.sections.started }}</h2>
      <span class="muted">{{ t.costs.sections.startedNote }}</span>
    </div>
    <CostSessionTable :lines="page.started" :total="page.startedTotal" :foot-label="t.costs.columns.startedSum" />
  </section>
</template>

<style scoped>
.session-notes {
  margin: -8px 0 20px;
}
</style>
