<script setup lang="ts">
/**
 * Die Kostenseite eines Features (kosten/07): Summe mit Einordnung und den Kennzahlen aus
 * kosten/12 (jede Session einmal, geänderte Dateien je Pfad einmal), die Tickets als
 * sortierbare Tabelle mit der Summe des Features als Fußzeile, darunter die Sessions am
 * Feature selbst. Der Zurück-Link führt ohne Verlauf zum Epic, sonst zu „Kosten“.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { lastActiveDayOf } from '../../costs/cost-totals'
import { featurePage } from '../../costs/scope-pages'
import { useCostsStore } from '../../stores/costs'
import CostPageFrame from './CostPageFrame.vue'
import CostSessionTable from './CostSessionTable.vue'
import CostSum from './CostSum.vue'
import CostTicketTable from './CostTicketTable.vue'
import './cost-page.css'

const props = defineProps<{ scope: { kind: 'feature'; id: string } }>()
const emit = defineEmits<{ back: [] }>()
const store = useCostsStore()
const t = useMessages()

const page = computed(() => store.context && featurePage(store.context, props.scope.id))
const lastActive = computed(() => page.value && store.data && lastActiveDayOf(store.data, page.value.sessions))
</script>

<template>
  <CostPageFrame
    :scope="scope"
    :title="page?.title ?? ''"
    :root="page?.path.replace(/\/$/, '')"
    :csv="t.costs.actions.csvFeature"
    :ids="page?.total.ids"
    :found="!!page"
    :empty="!page?.total.sum.sessions"
    :last-active-day="lastActive"
    @back="emit('back')"
  >
    <template #meta>
      <span>{{ t.costs.page.tickets(page?.tickets.length ?? 0) }}</span>
      <span aria-hidden="true">·</span>
    </template>
    <template v-if="page">
      <CostSum :total="page.total" />
      <section class="cost-section" aria-labelledby="cost-tickets-title">
        <div class="cost-section-head"><h2 id="cost-tickets-title">{{ t.costs.sections.tickets }}</h2></div>
        <CostTicketTable :tickets="page.tickets" :total="page.total" :shared="page.shared" />
      </section>
      <section v-if="page.direct.length" class="cost-section" aria-labelledby="cost-direct-title">
        <div class="cost-section-head">
          <h2 id="cost-direct-title">{{ t.costs.sections.featureSessions }}</h2>
        </div>
        <CostSessionTable :lines="page.direct" :total="page.directTotal" :foot-label="t.costs.columns.sum" />
      </section>
    </template>
  </CostPageFrame>
</template>
