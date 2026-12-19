<script setup lang="ts">
/**
 * Die Übersicht „Kosten“ (kosten/06, Variante A des Klick-Dummys): die Summe des Ordners mit
 * ihrer Einordnung, der Verlauf je Tag, die Features, „Ohne Ticket“, die teuersten Sessions und
 * die Aufschlüsselungen. Jede Zeile führt zu ihrer Kostenseite (kosten/07). Nur hier gibt es
 * „Preise konfigurieren“ und „Für das Team speichern“ (kosten/09): Nur dieser Klick schreibt die Momentaufnahme.
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { breakdownsOf, overlaps } from '../../costs/breakdowns'
import { toolRows } from '../../costs/figures'
import { costsOverview } from '../../costs/overview'
import { useCostsStore } from '../../stores/costs'
import { useSessionsStore } from '../../stores/sessions'
import { useTerminalsStore } from '../../stores/terminals'
import CostBreakdowns from './CostBreakdowns.vue'
import CostDayHistory from './CostDayHistory.vue'
import CostFeatureList from './CostFeatureList.vue'
import CostPageFrame from './CostPageFrame.vue'
import CostSum from './CostSum.vue'
import CostTopSessions from './CostTopSessions.vue'
import AppIcon from '../ui/AppIcon.vue'

const emit = defineEmits<{ back: [] }>()

const store = useCostsStore()
const sessions = useSessionsStore()
const terminals = useTerminalsStore()
const t = useMessages()

/** Der gewählte Tag im Verlauf. */
const selectedDay = ref<string | null>(null)

const overview = computed(() => store.data && costsOverview(store.data, store.range))
const breakdowns = computed(() => (overview.value ? breakdownsOf(overview.value.context, overview.value.total) : []))
const typesOverlap = computed(() => {
  const types = breakdowns.value.find((breakdown) => breakdown.kind === 'ticketType')
  return !!(types && overview.value && overlaps(types, overview.value.total.money))
})
const tools = computed(() => (overview.value ? toolRows(overview.value.total.sum.metrics) : []))
const openable = computed(() => new Set<string>((sessions.sessions ?? []).map(({ id }) => id)))

function openSession(id: string): void {
  const session = sessions.sessions?.find((one) => one.id === id)
  if (session) void terminals.openSession(session)
}
</script>

<template>
  <CostPageFrame
    :title="t.costs.title"
    :root="store.data?.root"
    :csv="t.costs.actions.csv"
    :ids="overview?.total.ids"
    :found="true"
    :empty="!!overview?.empty"
    :last-active-day="overview?.lastActiveDay"
    :prices="true"
    @back="emit('back')"
  >
    <template #actions>
      <button
        type="button"
        class="button quiet"
        data-cost-share
        :aria-disabled="store.sharing || undefined"
        @click="store.sharing || store.saveTeam()"
      >
        <AppIcon name="push" /> {{ t.costs.actions.shareTeam }}
      </button>
    </template>
    <template v-if="overview">
      <CostSum :total="overview.total" />
      <section class="cost-history-section" :aria-label="t.costs.history.title">
        <CostDayHistory v-model:selected="selectedDay" :days="overview.days" :range="store.range" />
      </section>
      <CostFeatureList
        v-model:grouped="store.groupByEpic"
        :features="overview.features"
        :epics="overview.epics"
        :without-ticket="overview.withoutTicket"
      />
      <CostTopSessions :rows="overview.topSessions" :range="store.range" :openable="openable" @open="openSession" />
      <CostBreakdowns :breakdowns="breakdowns" :tools="tools" :types-overlap="typesOverlap" />
    </template>
  </CostPageFrame>
</template>

<style scoped>
.cost-history-section {
  margin-bottom: 28px;
}
</style>
