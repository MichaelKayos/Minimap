<script setup lang="ts">
/**
 * „Ohne Ticket“ (kosten/07): die Sessions ohne Ticket, Feature und Epic als dieselbe Tabelle wie
 * beim Ticket, je Zeile „Mit Ticket verknüpfen“; außerhalb der App gestartete Sessions tragen den
 * Hinweis. Die Summe zeigt die Kennzahlen aus kosten/12.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { lastActiveDayOf } from '../../costs/cost-totals'
import { withoutTicketPage } from '../../costs/scope-pages'
import { useCostsStore } from '../../stores/costs'
import CostPageFrame from './CostPageFrame.vue'
import CostSessionsSection from './CostSessionsSection.vue'
import './cost-page.css'

defineProps<{ scope: { kind: 'without-ticket' } }>()
const emit = defineEmits<{ back: [] }>()
const store = useCostsStore()
const t = useMessages()

const page = computed(() => store.context && withoutTicketPage(store.context, t.value.costs.groups.noTicket))
const lastActive = computed(() => page.value && store.data && lastActiveDayOf(store.data, page.value.sessions))
</script>

<template>
  <CostPageFrame
    :scope="scope"
    :title="t.costs.groups.noTicket"
    :csv="t.costs.actions.csvList"
    :ids="page?.total.ids"
    :found="true"
    :empty="!page?.total.sum.sessions"
    :last-active-day="lastActive"
    @back="emit('back')"
  >
    <template #meta>
      <span>{{ t.costs.page.withoutTicket(page?.total.sum.sessions ?? 0) }}</span>
      <span aria-hidden="true">·</span>
    </template>
    <CostSessionsSection
      v-if="page"
      :lines="page.lines"
      :total="page.total"
      :foot-label="t.costs.columns.sum"
      :link="true"
    />
  </CostPageFrame>
</template>
