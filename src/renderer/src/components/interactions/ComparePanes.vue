<script setup lang="ts">
/**
 * Die beiden Seiten eines Vergleichs (agent-driven-interactions/36) oder ihr Diff. Ausrichtung, Aufteilung und
 * Ausblenden wechseln nur Klassen und `v-show`, die Seiten bleiben dieselben Elemente: Fokus und Rollposition
 * überstehen jeden Layoutwechsel. Eine abweichende Zeile trägt ein Zeichen und ein unsichtbares Wort, nicht nur Farbe.
 * Gleiches Rollen überträgt den Anteil der Rollstrecke; das Echo der anderen Seite zählt nicht.
 */
import { computed, useId, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import {
  COMPARE_SIDES,
  syncedTop,
  type CompareLayout,
  type CompareSide,
  type CompareSides
} from '../../interactions/compare-view'
import CompareDiff from './CompareDiff.vue'

const props = defineProps<{
  sides: CompareSides
  labels: Record<CompareSide, string>
  layout: CompareLayout
  ratio: number
  sync: boolean
}>()

const t = useMessages()
const words = computed(() => t.value.interactions.compare)
const id = useId()
const panes = useTemplateRef<HTMLElement[]>('panes')
const MARK: Record<CompareSide, string> = { first: '−', second: '＋' }
const columns = computed(() => `minmax(0, ${props.ratio}fr) minmax(0, ${100 - props.ratio}fr)`)
/** Die Aufteilung gilt nur, wo das Layout sie anbietet. */
const gridStyle = computed(() => (props.layout.controls.ratio ? { gridTemplateColumns: columns.value } : undefined))

function markOf(side: CompareSide, changed: boolean): string {
  return changed ? MARK[side] : ''
}
/** Eine Seite allein steht wie untereinander: über die volle Breite. */
const stacked = computed(() => props.layout.orientation === 'rows' || props.layout.panes.length < 2)

/** Die Seite, deren nächstes Rollen nur das Echo des eigenen Übertrags ist. */
let echo: HTMLElement | undefined

function scrolled(event: Event): void {
  const source = event.currentTarget
  if (!(source instanceof HTMLElement)) return
  if (echo === source) {
    echo = undefined
    return
  }
  if (!props.sync || !props.layout.controls.sync) return
  const target = panes.value?.find((pane) => pane !== source)
  if (!target) return
  const top = syncedTop(source, target)
  if (target.scrollTop === top) return
  echo = target
  target.scrollTop = top
}
</script>

<template>
  <div
    v-show="!layout.diff"
    class="compare-panes"
    :class="{ rows: stacked }"
    :style="gridStyle"
    data-test="compare-panes"
  >
    <section
      v-for="side in COMPARE_SIDES"
      v-show="layout.panes.includes(side)"
      :key="side"
      ref="panes"
      class="pane"
      tabindex="0"
      :aria-labelledby="`${id}-${side}`"
      :data-side="side"
      @scroll="scrolled"
    >
      <h4 :id="`${id}-${side}`" dir="auto">{{ labels[side] }}</h4>
      <div v-for="line in sides[side]" :key="line.number" class="line" :class="{ changed: line.changed }">
        <span class="number" aria-hidden="true">{{ line.number }}</span>
        <span class="mark" aria-hidden="true">{{ markOf(side, line.changed) }}</span>
        <span v-if="line.changed" class="visually-hidden">{{ words.onlyIn(labels[side]) }}</span>
        <span class="text" dir="auto">{{ line.text }}</span>
      </div>
    </section>
  </div>
  <CompareDiff v-if="layout.diff" :diff="sides.diff" />
</template>

<style scoped>
.compare-panes {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
  min-width: 0;
}

.compare-panes.rows {
  grid-template-columns: minmax(0, 1fr);
}

.pane,
.compare-diff {
  min-width: 0;
  max-height: var(--compare-height, 320px);
  overflow: auto;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  font-family: var(--mono);
  font-size: var(--text-s);
}

.pane:focus-visible,
.compare-diff:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}

h4 {
  position: sticky;
  top: 0;
  margin: 0;
  padding: 4px 10px;
  border-bottom: 1px solid var(--line);
  background: var(--surface);
  font-family: var(--sans);
  font-weight: 600;
}

.line {
  display: grid;
  grid-template-columns: 3ch 2ch minmax(0, 1fr);
  gap: 6px;
  padding: 0 10px 0 4px;
}

.pane[data-side='first'] .changed {
  background: var(--diff-removed-bg);
}

.pane[data-side='second'] .changed {
  background: var(--diff-added-bg);
}

.number {
  color: var(--hidden);
  text-align: right;
  user-select: none;
  font-variant-numeric: tabular-nums;
}

.mark {
  font-weight: 700;
  user-select: none;
}

.text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
