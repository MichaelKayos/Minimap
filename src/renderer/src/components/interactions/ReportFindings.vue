<script setup lang="ts">
/**
 * Filter, Ansicht und die gezeigten Befunde eines Berichts (agent-driven-interactions/30), aus `ReportBlock` gelöst:
 * Tabelle oder Diagramm lesen dieselben Zeilen; ohne gezeigten Befund steht ein Hinweis an ihrer Stelle.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { Picks } from '../../interactions/report-picks'
import { REPORT_FILTERS, type EvidenceState, type FindingRow } from '../../interactions/report-view'
import ReportChart from './ReportChart.vue'
import ReportTable from './ReportTable.vue'

defineProps<{
  shown: FindingRow[]
  groups: { state: EvidenceState; ids: string[] }[]
  selected: string | undefined
  picks: Picks | undefined
}>()
const emit = defineEmits<{ select: [id: string, focus?: boolean]; pick: [id: string, picked: boolean] }>()
const filter = defineModel<(typeof REPORT_FILTERS)[number]>('filter', { required: true })
const view = defineModel<'table' | 'chart'>('view', { required: true })

const messages = useMessages()
const t = computed(() => messages.value.interactions.report)
</script>

<template>
  <div class="control-row">
    <div class="segmented" role="group" :aria-label="t.filter">
      <button
        v-for="each in REPORT_FILTERS"
        :key="each"
        type="button"
        :aria-pressed="filter === each"
        :data-test="`filter-${each}`"
        @click="filter = each"
      >
        {{ t.filters[each] }}
      </button>
    </div>
    <div class="segmented" role="group" :aria-label="t.view">
      <button
        v-for="each in ['table', 'chart'] as const"
        :key="each"
        type="button"
        :aria-pressed="view === each"
        @click="view = each"
      >
        {{ t[each] }}
      </button>
    </div>
  </div>
  <p v-if="!shown.length" class="note">{{ t.noneShown }}</p>
  <ReportTable
    v-else-if="view === 'table'"
    :rows="shown"
    :selected="selected"
    :picks="picks"
    @select="(id, focus) => emit('select', id, focus)"
    @pick="(id, picked) => emit('pick', id, picked)"
  />
  <ReportChart v-else :groups="groups" :rows="shown" :selected="selected" @select="(id) => emit('select', id)" />
</template>

<style scoped>
.note {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
