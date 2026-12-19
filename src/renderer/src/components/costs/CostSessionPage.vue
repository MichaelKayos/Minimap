<script setup lang="ts">
/**
 * Die Kostenseite einer Session (kosten/07): im Kopf Kennung, Status und wo sie zählt (Tickets,
 * Feature, Epic, je ein Verweis; `CostSessionPlaces.vue`) mit „Session öffnen“ (`CostOpenSession.vue`);
 * darunter Summe, Tabellen, Kennzahlen, Verlauf und gestartete Sessions (`CostSessionBody.vue`).
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { lastActiveDayOf } from '../../costs/cost-totals'
import { sessionPage } from '../../costs/session-page'
import { useCostsStore } from '../../stores/costs'
import CostOpenSession from './CostOpenSession.vue'
import CostPageFrame from './CostPageFrame.vue'
import CostSessionBody from './CostSessionBody.vue'
import CostSessionPlaces from './CostSessionPlaces.vue'

const props = defineProps<{ scope: { kind: 'session'; id: string } }>()
const emit = defineEmits<{ back: [] }>()
const store = useCostsStore()
const t = useMessages()

const selectedDay = ref<string | null>(null)
const page = computed(() => store.context && sessionPage(store.context, props.scope.id))
const lastActive = computed(() => page.value && store.data && lastActiveDayOf(store.data, page.value.sessions))
</script>

<template>
  <CostPageFrame
    :scope="scope"
    :title="page?.title ?? ''"
    :csv="t.costs.actions.csvSession"
    :ids="page?.total.ids"
    :found="!!page"
    :empty="!page?.total.sum.sessions"
    :last-active-day="lastActive"
    @back="emit('back')"
  >
    <template #meta>
      <code class="mono" data-cost-session-id>{{ scope.id }}</code>
      <span aria-hidden="true">·</span>
      <CostSessionPlaces v-if="page" :page="page" />
    </template>
    <template #actions>
      <CostOpenSession :id="scope.id" />
    </template>
    <CostSessionBody v-if="page" v-model:selected-day="selectedDay" :page="page" />
  </CostPageFrame>
</template>
