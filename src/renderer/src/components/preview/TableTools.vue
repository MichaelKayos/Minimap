<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch, onBeforeUnmount } from 'vue'
import { api } from '../../app/api'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { observeDocumentSize } from '../../preview/document-size'
import { bindTable, orderRows, type TableOrder } from '../../preview/table-navigation'
import { cellText, exportTable, tableRows, type TableFormat } from '../../preview/table-export'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ block: HTMLElement }>()
const messages = useMessages()
const labels = computed(() => messages.value.tables)
const table = computed(() => props.block.querySelector('table')!)
const tools = computed(() => props.block.querySelector('.table-tools')!)
const large = ref(false)
const modalTools = useTemplateRef<HTMLElement>('modalTools')
const enlarged = useTemplateRef<HTMLTableElement>('enlarged')
const format = ref<TableFormat>('markdown')
const feedback = ref<'copied' | 'failed'>()
const overflow = ref(false)
const order = shallowRef<TableOrder>()
const selected = shallowRef<HTMLTableCellElement>()
const snapshot = shallowRef<string[][]>([])
let original: HTMLTableRowElement[] = []
let signature: string | undefined
let timer: ReturnType<typeof setTimeout> | undefined

function sort(column?: number) {
  const current = order.value
  order.value =
    column === undefined ? undefined : { column, descending: current?.column === column && !current.descending }
  orderRows(table.value, original, order.value, currentLocale())
  if (large.value) snapshot.value = tableRows(table.value)
}

function select(cell: HTMLTableCellElement) {
  selected.value?.removeAttribute('data-selected')
  selected.value = cell
  cell.setAttribute('data-selected', '')
}

async function copy(value: string) {
  const result = await api.clipboard.writeText(value).catch(() => undefined)
  feedback.value = result?.ok ? 'copied' : 'failed'
  clearTimeout(timer)
  timer = setTimeout(() => {
    feedback.value = undefined
  }, 2000)
}
onBeforeUnmount(() => clearTimeout(timer))

function copyCell(cell = selected.value) {
  if (cell) void copy(cellText(cell))
}

function sorted(index: number) {
  const current = order.value
  if (!current || current.column !== index) return undefined
  return current.descending ? ('descending' as const) : ('ascending' as const)
}
const status = computed(() => (feedback.value ? labels.value[feedback.value] : ''))
async function close() {
  large.value = false
  selected.value = undefined
  await nextTick()
  tools.value.querySelector<HTMLButtonElement>('.table-large')?.focus({ preventScroll: true })
}
function show() {
  snapshot.value = tableRows(table.value)
  large.value = true
}

function bind(element: HTMLTableElement) {
  const stop = bindTable(element, { select, sort, copy: copyCell }, labels.value.sort)
  const measure = () => {
    overflow.value = element.scrollWidth > element.clientWidth + 1
  }
  measure()
  const disconnect = observeDocumentSize(measure, element)
  return () => {
    stop()
    disconnect()
  }
}

watch(
  table,
  (element, _, cleanup) => {
    selected.value = undefined
    large.value = false
    const headings = JSON.stringify(Array.from(element.querySelectorAll('th'), cellText))
    if (signature !== headings) order.value = undefined
    signature = headings
    original = Array.from(element.querySelectorAll<HTMLTableRowElement>('tbody > tr'))
    if (order.value) orderRows(element, original, order.value, currentLocale())
    cleanup(bind(element))
  },
  { immediate: true }
)

watch(
  enlarged,
  (element, _, cleanup) => {
    if (!element) return
    cleanup(bind(element))
  },
  { flush: 'post' }
)
</script>

<template>
  <Teleport :to="modalTools ?? tools">
    <span v-if="overflow" class="table-hint">{{ labels.hint }}</span>
    <button type="button" class="button table-reset" :disabled="!order" @click="sort()">{{ labels.reset }}</button>
    <button type="button" class="button copy-cell" :disabled="!selected" @click="copyCell()">{{ labels.cell }}</button>
    <select v-model="format" :aria-label="labels.format">
      <option v-for="(label, id) in labels.formats" :key="id" :value="id">{{ label }}</option>
    </select>
    <button type="button" class="button copy-table" @click="copy(exportTable(tableRows(table), format))">
      {{ labels.copy }}
    </button>
    <button v-if="!large" type="button" class="button table-large" @click="show">{{ labels.large }}</button>
    <span role="status" class="table-feedback">{{ status }}</span>
  </Teleport>
  <ModalDialog v-if="large" class="modal-dialog table-dialog" :aria-label="labels.title" return-focus @close="close">
    <header class="dialog-heading">
      <h1>{{ labels.title }}</h1>
      <button class="button" type="button" autofocus @click="close">{{ labels.close }}</button>
    </header>
    <div ref="modalTools" class="table-tools"></div>
    <table ref="enlarged">
      <thead>
        <tr>
          <th v-for="(label, index) in snapshot[0]" :key="index" :aria-sort="sorted(index)">
            {{ label }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, index) in snapshot.slice(1)" :key="index">
          <td v-for="(value, column) in row" :key="column">{{ value }}</td>
        </tr>
      </tbody>
    </table>
  </ModalDialog>
</template>
<style src="./table-tools.css"></style>
