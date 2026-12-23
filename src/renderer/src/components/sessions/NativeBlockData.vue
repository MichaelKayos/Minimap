<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import {
  DATA_PAGE,
  assignmentState,
  chartBars,
  csvName,
  dataCsv,
  shownRows,
  type DataBlock,
  type DataOrder,
  type DataRow
} from '../../sessions/native-data-view'
import NativeDataChart from './NativeDataChart.vue'
import NativeDataEvidence from './NativeDataEvidence.vue'
import NativeDataTable from './NativeDataTable.vue'

/**
 * Eine Datensicht im Verlauf (native-agent-sessions/49) und im Compose-Baum (agent-driven-interactions/37). Tabelle,
 * Diagramm, Umfang und Export lesen dieselben angezeigten Zeilen; alles hier ist lokal und löst keine Aktion beim
 * Host aus. Der Platz `actions` ersetzt am Beleg die Übernahme in den Composer.
 */
/** `plain`: ein Datensatz ohne Belege (Ticket 44, berechnete Rangfolge): nur lesen, keine Zeile wählen, kein Beleg. */
const props = defineProps<{ block: DataBlock; plain?: boolean }>()
const emit = defineEmits<{ quote: [text: string] }>()
defineSlots<{ actions?(props: { row: DataRow }): unknown }>()

const messages = useMessages()
const t = computed(() => messages.value.nativeChat.blocks.data)
const view = ref<'table' | 'chart'>('table')
const order = shallowRef<DataOrder>()
const limit = ref(DATA_PAGE)
const selected = ref<string>()
const exportUrl = ref<string>()
const evidence = useTemplateRef('evidence')
const downloadLink = useTemplateRef<HTMLAnchorElement>('downloadLink')
const exportButton = useTemplateRef<HTMLButtonElement>('exportButton')
const scopeId = useId()

const rows = computed(() => shownRows(props.block, order.value, limit.value, currentLocale()))
const bars = computed(() => chartBars(props.block, rows.value))
const unit = computed(() => props.block.columns.find((column) => column.key === props.block.chart?.value)?.unit)
const scope = computed(() => t.value.scope(rows.value.length, props.block.rows.length, props.block.columns.length))
const origin = computed(() => {
  const named = props.block.sources.map((source) =>
    source.revision ? `${source.label} · ${t.value.revision} ${source.revision}` : source.label
  )
  return named.length ? `${t.value.origin}: ${named.join('; ')}` : t.value.noSource
})
const row = computed(() => props.block.rows.find((item) => item.rowId === selected.value))
const states = computed(
  () => new Map(rows.value.map((item) => [item.rowId, assignmentState(props.block, item, t.value)]))
)

function sort(index: number) {
  order.value = { column: index, descending: order.value?.column === index && !order.value.descending }
}
async function select(rowId: string) {
  selected.value = rowId
  await nextTick()
  evidence.value?.focus()
}

function closeExport() {
  if (!exportUrl.value) return
  URL.revokeObjectURL(exportUrl.value)
  exportUrl.value = undefined
  // Der Fokus bleibt am Export, wenn sein Link verschwindet.
  if (downloadLink.value && document.activeElement === downloadLink.value) exportButton.value?.focus()
}
function cancelExport() {
  closeExport()
  exportButton.value?.focus()
}
async function toggleExport() {
  if (exportUrl.value) return closeExport()
  const csv = dataCsv(props.block, rows.value)
  exportUrl.value = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }))
  await nextTick()
  downloadLink.value?.focus()
}
// Ein geänderter Umfang braucht einen neuen Blick auf den Export.
watch(rows, closeExport)
onBeforeUnmount(closeExport)
</script>
<template>
  <header class="control-row">
    <strong data-find-text>{{ block.title }}</strong>
    <div v-if="block.chart" class="segmented" role="group" :aria-label="t.view">
      <button
        v-for="item in ['table', 'chart'] as const"
        :key="item"
        type="button"
        :aria-pressed="view === item"
        @click="view = item"
      >
        {{ t[item] }}
      </button>
    </div>
  </header>
  <NativeDataTable
    v-if="view === 'table'"
    :block="block"
    :rows="rows"
    :order="order"
    :selected="selected"
    :states="states"
    :plain="plain"
    @sort="sort"
    @select="select"
  />
  <NativeDataChart
    v-else
    :title="block.title"
    :bars="bars"
    :unit="unit"
    :selected="selected"
    :states="states"
    :plain="plain"
    @select="select"
  />
  <p v-if="!plain" class="note origin">{{ origin }}</p>
  <div class="control-row">
    <span :id="scopeId" class="note scope">{{ scope }}</span>
    <button v-if="rows.length < block.rows.length" class="button quiet small" type="button" @click="limit += DATA_PAGE">
      {{ t.more }}
    </button>
    <button
      ref="exportButton"
      class="button quiet small"
      type="button"
      :aria-expanded="!!exportUrl"
      :aria-describedby="scopeId"
      @click="toggleExport"
    >
      {{ t.export }}
    </button>
  </div>
  <div v-if="exportUrl" class="control-row export">
    <a
      ref="downloadLink"
      class="button small"
      :href="exportUrl"
      :download="csvName(block)"
      :aria-describedby="scopeId"
      >{{ t.download }}</a
    >
    <button class="button quiet small" type="button" @click="cancelExport">{{ t.cancel }}</button>
  </div>
  <NativeDataEvidence v-if="row && !plain" ref="evidence" :block="block" :row="row" @quote="emit('quote', $event)">
    <template v-if="$slots['actions']" #default><slot name="actions" :row="row" /></template>
  </NativeDataEvidence>
</template>
<style scoped>
header strong {
  flex: 1;
  min-width: 0;
}
.note {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
