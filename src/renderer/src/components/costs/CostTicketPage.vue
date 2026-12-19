<script setup lang="ts">
/**
 * Die Kostenseite eines Tickets (kosten/07): Kopf mit Nummer, Ticket-Typ und Feature,
 * „Ticket öffnen“ (Details im Board), die Summe mit den Kennzahlen aus kosten/12 und die
 * Sessions als sortierbare Tabelle mit Status, Beginn, Laufzeit, Betrag, Anteil und Hinweisen.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { lastActiveDayOf } from '../../costs/cost-totals'
import { ticketPage } from '../../costs/scope-pages'
import { useCostsStore } from '../../stores/costs'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import AppIcon from '../ui/AppIcon.vue'
import CostPageFrame from './CostPageFrame.vue'
import CostScopeLink from './CostScopeLink.vue'
import CostSessionsSection from './CostSessionsSection.vue'
import './cost-page.css'

const props = defineProps<{ scope: { kind: 'ticket'; id: string } }>()
const emit = defineEmits<{ back: [] }>()
const store = useCostsStore()
const navigation = useWorkflowNavigationStore()
const t = useMessages()

const page = computed(() => store.context && ticketPage(store.context, props.scope.id))
const lastActive = computed(() => page.value && store.data && lastActiveDayOf(store.data, page.value.sessions))
</script>

<template>
  <CostPageFrame
    :scope="scope"
    :title="page?.title ?? ''"
    :csv="t.costs.actions.csvTicket"
    :ids="page?.total.ids"
    :found="!!page"
    :empty="!page?.total.sum.sessions"
    :last-active-day="lastActive"
    @back="emit('back')"
  >
    <template #title> <span class="ticket-number">#{{ page?.number }}</span> {{ page?.title }} </template>
    <template #meta>
      <span data-cost-ticket-type>{{ t.workflow.types[page?.type ?? ''] ?? page?.type }}</span>
      <span aria-hidden="true">·</span>
      <template v-if="page?.feature">
        <CostScopeLink :scope="{ kind: 'feature', id: page.feature.id }">{{ page.feature.title }}</CostScopeLink>
        <span aria-hidden="true">·</span>
      </template>
    </template>
    <template #actions>
      <button type="button" class="button quiet" data-cost-open-ticket @click="navigation.openTicket(scope.id)">
        <AppIcon name="ticket" /> {{ t.costs.actions.openTicket }}
      </button>
    </template>
    <CostSessionsSection v-if="page" :lines="page.lines" :total="page.total" :foot-label="t.costs.columns.ticketSum" />
  </CostPageFrame>
</template>

<style scoped>
.ticket-number {
  color: var(--muted);
  font-weight: 400;
}
</style>
