<script setup lang="ts">
/**
 * Die Kostenseite eines Epics (kosten/07): Summe wie auf der Übersicht (jede Session einmal) mit
 * den Kennzahlen aus kosten/12, seine Features als Zeilen wie in der Feature-Liste mit „% des
 * Epics“ und die direkt mit ihm verknüpften Sessions (kosten/13).
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { lastActiveDayOf } from '../../costs/cost-totals'
import { epicPage } from '../../costs/scope-pages'
import { metricsText } from '../../costs/summary'
import { useCostsStore } from '../../stores/costs'
import CostPageFrame from './CostPageFrame.vue'
import CostRowItem from './CostRowItem.vue'
import CostSessionTable from './CostSessionTable.vue'
import CostSum from './CostSum.vue'
import './cost-page.css'

const props = defineProps<{ scope: { kind: 'epic'; id: string } }>()
const emit = defineEmits<{ back: [] }>()
const store = useCostsStore()
const t = useMessages()

const page = computed(() => store.context && epicPage(store.context, props.scope.id))
const lastActive = computed(() => page.value && store.data && lastActiveDayOf(store.data, page.value.sessions))
</script>

<template>
  <CostPageFrame
    :scope="scope"
    :title="page?.title ?? ''"
    :csv="t.costs.actions.csvEpic"
    :ids="page?.total.ids"
    :found="!!page"
    :empty="!page?.total.sum.sessions"
    :last-active-day="lastActive"
    @back="emit('back')"
  >
    <template #meta>
      <span>{{ t.costs.page.epicSessions(page?.total.sum.sessions ?? 0) }}</span>
      <span aria-hidden="true">·</span>
    </template>
    <template v-if="page">
      <CostSum :total="page.total" />
      <section v-if="page.features.length" class="cost-section" aria-labelledby="cost-features-title">
        <div class="cost-section-head"><h2 id="cost-features-title">{{ t.costs.sections.features }}</h2></div>
        <div class="cost-rows">
          <CostRowItem
            v-for="feature in page.features"
            :key="feature.id"
            :row="feature"
            :scope="{ kind: 'feature', id: feature.id }"
            share-of="epic"
            :detail="t.costs.page.tickets(feature.tickets)"
            :path="feature.path"
            :metrics="metricsText(feature.total.sum.metrics)"
          />
        </div>
      </section>
      <section v-if="page.direct.length" class="cost-section" aria-labelledby="cost-direct-title">
        <div class="cost-section-head"><h2 id="cost-direct-title">{{ t.costs.sections.epicSessions }}</h2></div>
        <CostSessionTable :lines="page.direct" :total="page.directTotal" :foot-label="t.costs.columns.sum" />
      </section>
    </template>
  </CostPageFrame>
</template>
