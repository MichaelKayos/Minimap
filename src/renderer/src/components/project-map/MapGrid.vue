<script setup lang="ts">
// Die Karte als Raster (projektkarte/04): eine Spalte je Stufe, eine Bahn je Idee, eine Zeile je Session. Ein Tabstopp,
// Pfeile folgen Herkunft (links) und Folgen (rechts), hoch und runter in der Spalte; Enter wählt, Esc hebt die Auswahl
// auf. Kanten nur für die Auswahl (Entscheidung 4), der Rest bleibt stehen und wird leiser. Kopf der Bahn, Feature und
// Ticket bleiben beim Bildlauf oben in ihrem Bereich stehen, damit jede Zeile ihre Herkunft behält.
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { STAGES, type MapSessionStatus, type Stage } from '../../../../shared/project-map'
import { edgePaths } from '../../project-map/edges'
import { neighbour, type Cell, type Index, type Layout } from '../../project-map/layout'
import type { MapTexts } from '../../../../shared/i18n/de/project-map'
import MapCell from './MapCell.vue'

const props = defineProps<{
  index: Index
  layout: Layout
  folded: Record<string, number>
  related: Set<string> | undefined
  zoom: 'out' | 'in'
  texts: MapTexts
  sessionWord: (status: MapSessionStatus) => string
}>()
const selected = defineModel<string | undefined>('selected')
const grid = ref<HTMLElement>()
const root = ref<HTMLElement>()
const focused = ref<string>()
const edges = ref<string[]>([])

const stages = computed<Stage[]>(() =>
  props.zoom === 'out' ? ['idea', 'feature', 'ticket'] : STAGES.filter((s) => s !== 'idea')
)
const headOf = (stage: Stage): string =>
  props.zoom === 'out' && stage === 'ticket' ? props.texts.outcome : props.texts.stages[stage]
const cells = computed(() => [
  ...props.layout.headers.map((cell) => ({ stage: 'header' as const, cell })),
  ...stages.value.flatMap((stage) => (props.layout.cells[stage] ?? []).map((cell) => ({ stage, cell })))
])
const ids = computed(() => cells.value.flatMap(({ cell }) => (cell.kind === 'node' ? [cell.node.id] : [])))
const tabStop = computed(
  () => [focused.value, selected.value].find((id) => id && ids.value.includes(id)) ?? ids.value[0]
)

/** Der Kopf einer Bahn reicht in Nah über die ganze Bahn, damit er beim Bildlauf oben stehen bleibt. */
const laneSpan = (row: number): number => props.layout.lanes.find((lane) => lane.row === row)?.span ?? 1
const place = (stage: Stage | 'header', cell: Cell): Record<string, string> => ({
  gridColumn: stage === 'header' ? `1 / span ${stages.value.length}` : String(stages.value.indexOf(stage) + 1),
  gridRow: `${cell.row + 1} / span ${stage === 'header' ? laneSpan(cell.row) : cell.span}`
})
function focusNode(id: string): void {
  focused.value = id
  void nextTick(() => grid.value?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)?.focus())
}

function onKey(event: KeyboardEvent): void {
  const current = tabStop.value
  if (!current) return
  if (event.key === 'Enter' || event.key === ' ') {
    selected.value = current
    event.preventDefault()
    return
  }
  const next = neighbour(props.index, props.layout, current, event.key)
  if (!next || !ids.value.includes(next)) return
  event.preventDefault()
  if (grid.value?.querySelector(`[data-id="${CSS.escape(next)}"]`)) focusNode(next)
}

/** Linien zwischen benachbarten Knoten der Auswahl, gerechnet aus den Kästen; nichts, solange nichts gewählt ist. */
async function drawEdges(): Promise<void> {
  await nextTick()
  const box = root.value?.getBoundingClientRect()
  if (!box || !props.related) return void (edges.value = [])
  const rects = new Map<string, DOMRect>()
  for (const el of grid.value?.querySelectorAll<HTMLElement>('[data-id]') ?? []) {
    const id = el.dataset['id']
    if (id && props.related.has(id)) rects.set(id, el.getBoundingClientRect())
  }
  edges.value = edgePaths(props.index, rects, box, props.zoom)
}

/**
 * Nur bis zum sichtbaren Rand scrollen, ohne Schwenk (Entscheidung 4). Oben halten die
 * stehenden Köpfe Platz frei, unten die Übersicht und, im schmalen Fenster, die Details.
 */
function visibleBottom(scroller: HTMLElement, view: DOMRect) {
  const covers = [...(scroller.parentElement ?? scroller).querySelectorAll<HTMLElement>('.map-overview')]
    .map((cover) => cover.getBoundingClientRect().top)
    .filter((top) => top > view.top && top < view.bottom)
  return Math.min(view.bottom, ...covers) - 12
}
function revealRow(id: string): void {
  const el = grid.value?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)
  const scroller = root.value?.parentElement
  if (!el || !scroller) return
  const box = el.getBoundingClientRect()
  const view = scroller.getBoundingClientRect()
  const bottom = visibleBottom(scroller, view)
  const top = view.top + (props.zoom === 'in' ? 76 : 40)
  if (box.left < view.left) scroller.scrollLeft -= view.left - box.left
  else if (box.right > view.right) scroller.scrollLeft += box.right - view.right
  if (box.top < top) scroller.scrollTop -= top - box.top
  else if (box.bottom > bottom) scroller.scrollTop += box.bottom - bottom
}

let frame = 0
const redraw = (): void => {
  if (!props.related || frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    void drawEdges()
  })
}
const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(redraw)
watch(root, (el, old) => {
  if (old) resize?.unobserve(old)
  if (el) resize?.observe(el)
  old?.parentElement?.removeEventListener('scroll', redraw)
  el?.parentElement?.addEventListener('scroll', redraw, { passive: true })
})
onBeforeUnmount(() => {
  resize?.disconnect()
  cancelAnimationFrame(frame)
  root.value?.parentElement?.removeEventListener('scroll', redraw)
})
watch(() => [props.related, props.layout], drawEdges, { immediate: true })
watch(selected, (id) => {
  if (id) void nextTick(() => revealRow(id))
})
</script>

<template>
  <div
    ref="root"
    class="map-grid"
    :class="zoom"
    :style="{
      gridTemplateColumns:
        zoom === 'out'
          ? 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.4fr)'
          : `repeat(${stages.length}, minmax(8.5rem, 1fr))`
    }"
  >
    <div v-for="(stage, at) in stages" :key="stage" class="stage-head" :style="{ gridColumn: String(at + 1) }">
      {{ headOf(stage) }}
    </div>
    <div
      v-for="lane in layout.lanes"
      :key="lane.id"
      class="lane"
      :class="{ first: lane.row === 1 }"
      :style="{ gridColumn: `1 / span ${stages.length}`, gridRow: `${lane.row + 1} / span ${lane.span}` }"
    />
    <div v-if="layout.dropped" class="dropped" :style="{ gridColumn: '1', gridRow: String(layout.rows + 2) }">
      {{ texts.dropped(layout.dropped) }}
    </div>
    <svg class="edges" aria-hidden="true"><path v-for="(d, i) in edges" :key="i" :d="d" /></svg>
    <div ref="grid" class="map-cells" role="group" :aria-label="texts.title" @keydown="onKey">
      <template v-for="{ stage, cell } in cells" :key="`${stage}:${cell.row}`">
        <MapCell
          :cell="cell"
          :header="stage === 'header'"
          :style="place(stage, cell)"
          :index="index"
          :texts="texts"
          :session-word="sessionWord"
          :related="related"
          :tab-stop="tabStop"
          :folded="folded"
          v-model:selected="selected"
          @focus-node="(id) => (focused = id)"
        />
      </template>
    </div>
  </div>
</template>

<style scoped src="./project-grid.css"></style>
