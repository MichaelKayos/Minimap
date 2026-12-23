<script setup lang="ts">
// Die Karte als Raster (projektkarte/04): eine Spalte je Stufe, eine Bahn je Idee, eine Zeile je Session. Ein Tabstopp,
// Pfeile folgen Herkunft (links) und Folgen (rechts), hoch und runter in der Spalte; Enter wählt, Esc hebt die Auswahl
// auf. Kanten nur für die Auswahl (Entscheidung 4), der Rest bleibt stehen und wird leiser. Kopf der Bahn, Feature und
// Ticket bleiben beim Bildlauf oben in ihrem Bereich stehen, damit jede Zeile ihre Herkunft behält.
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { STAGES, type MapNode, type SessionStatus, type Stage } from './daten'
import { featureSummary, neighbour, spokenLabel, statusTone, statusWord, type Cell, type Index, type Layout } from './karte'
import type { MapTexts } from './texte'
import { m } from '@src/renderer/src/composables/use-i18n'

const props = defineProps<{
  index: Index
  layout: Layout
  folded: Record<string, number>
  related: Set<string> | undefined
  zoom: 'out' | 'in'
  texts: MapTexts
  sessionWord: (status: SessionStatus) => string
}>()
const selected = defineModel<string | undefined>('selected')
const grid = ref<HTMLElement>()
const root = ref<HTMLElement>()
const focused = ref<string>()
const edges = ref<string[]>([])

const stages = computed<Stage[]>(() => (props.zoom === 'out' ? ['idea', 'feature', 'ticket'] : STAGES.filter((s) => s !== 'idea')))
const headOf = (stage: Stage): string => (props.zoom === 'out' && stage === 'ticket' ? props.texts.outcome : props.texts.stages[stage])
const cells = computed(() => [
  ...props.layout.headers.map((cell) => ({ stage: 'header' as const, cell })),
  ...stages.value.flatMap((stage) => (props.layout.cells[stage] ?? []).map((cell) => ({ stage, cell })))
])
const first = computed(() => cells.value.find(({ cell }) => cell.kind === 'node'))
const tabStop = computed(() => focused.value ?? selected.value ?? (first.value?.cell.kind === 'node' ? first.value.cell.node.id : undefined))

/** Der Kopf einer Bahn reicht in Nah über die ganze Bahn, damit er beim Bildlauf oben stehen bleibt. */
const laneSpan = (row: number): number => props.layout.lanes.find((lane) => lane.row === row)?.span ?? 1
const place = (stage: Stage | 'header', cell: Cell): Record<string, string> => ({
  gridColumn: stage === 'header' ? `1 / span ${stages.value.length}` : String(stages.value.indexOf(stage) + 1),
  gridRow: `${cell.row + 1} / span ${stage === 'header' ? laneSpan(cell.row) : cell.span}`
})
const label = (node: MapNode): string => spokenLabel(props.index, node, props.texts, props.sessionWord)
const word = (node: MapNode): string => statusWord(node, props.texts, props.sessionWord, props.index)
const tone = (node: MapNode): string | undefined => statusTone(node, props.index)
const faint = (id: string): boolean => !!props.related && !props.related.has(id)
const summary = (feature: string) => featureSummary(props.index, feature)
const running = (feature: string): number => summary(feature).sessions.filter((s) => s.status === 'running').length
const unexplored = (node: MapNode): boolean => node.stage === 'idea' && !props.index.features.some((f) => f.ideas.includes(node.id))
/** Branchnamen brechen nur nach einem Schrägstrich, nie mitten im Wort. */
const branchParts = (title: string): string[] => title.split(/(?<=\/)/)

function focusNode(id: string): void {
  focused.value = id
  void nextTick(() => grid.value?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)?.focus())
}

function onKey(event: KeyboardEvent): void {
  const current = focused.value ?? tabStop.value
  if (!current) return
  if (event.key === 'Enter' || event.key === ' ') {
    selected.value = current
    event.preventDefault()
    return
  }
  const next = neighbour(props.index, props.layout, current, event.key)
  if (next === undefined) return
  event.preventDefault()
  if (grid.value?.querySelector(`[data-id="${CSS.escape(next)}"]`)) focusNode(next)
}

/** Linien zwischen benachbarten Knoten der Auswahl, gerechnet aus den Kästen; nichts, solange nichts gewählt ist. */
async function drawEdges(): Promise<void> {
  await nextTick()
  const box = root.value?.getBoundingClientRect()
  if (!box || !props.related) return void (edges.value = [])
  const rect = (id: string) => grid.value?.querySelector(`[data-id="${CSS.escape(id)}"]`)?.getBoundingClientRect()
  const paths: string[] = []
  for (const id of props.related) {
    const node = props.index.byId.get(id)
    const parent = node && parentId(node)
    const header = props.zoom === 'in' && node?.stage === 'feature'
    const from = parent && !header && props.related.has(parent) ? rect(parent) : undefined
    const to = rect(id)
    if (!from || !to) continue
    if (to.left >= from.left && to.left < from.right) {
      // Abzweigung in derselben Spalte: vom Fuß der Quelle senkrecht hinab, dann waagrecht hinein.
      const x = from.left - box.left + 7
      paths.push(`M${x} ${from.bottom - box.top} V${to.top + 16 - box.top} H${to.left - box.left}`)
      continue
    }
    const x1 = from.right - box.left
    const y1 = from.top + Math.min(from.height / 2, 18) - box.top
    const x2 = to.left - box.left
    const y2 = to.top + Math.min(to.height / 2, 18) - box.top
    const mid = x2 > x1 ? (x1 + x2) / 2 : x1 + 8
    paths.push(`M${x1} ${y1} C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`)
  }
  edges.value = paths
}

function parentId(node: MapNode): string | undefined {
  if (node.stage === 'feature') return node.ideas[0]
  if (node.stage === 'ticket') return node.feature
  if (node.stage === 'session') return node.from?.session ?? node.ticket
  if (node.stage === 'worktree') return node.session
  if (node.stage === 'pr') return node.worktree
  return undefined
}

/**
 * Nur senkrecht in Sicht rücken, ohne Schwenk: Die Spalten links bleiben stehen (Entscheidung 4). Oben halten die
 * stehenden Köpfe Platz frei, unten die Übersicht und, im schmalen Fenster, die Details.
 */
function revealRow(id: string): void {
  const el = grid.value?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)
  const scroller = root.value?.parentElement
  if (!el || !scroller) return
  const box = el.getBoundingClientRect()
  const view = scroller.getBoundingClientRect()
  const covers = [...document.querySelectorAll<HTMLElement>('.map-details, .map-overview')]
    .map((cover) => cover.getBoundingClientRect().top)
    .filter((top) => top > view.top && top < view.bottom)
  const bottom = Math.min(view.bottom, ...covers) - 12
  const top = view.top + (props.zoom === 'in' ? 76 : 40)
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
watch(root, (el, old) => {
  old?.parentElement?.removeEventListener('scroll', redraw)
  el?.parentElement?.addEventListener('scroll', redraw, { passive: true })
})
onBeforeUnmount(() => root.value?.parentElement?.removeEventListener('scroll', redraw))
watch(() => [props.related, props.layout], drawEdges, { immediate: true })
watch(selected, (id) => {
  if (id) void nextTick(() => revealRow(id))
})
</script>

<template>
  <div ref="root" class="map-grid" :class="zoom" :style="{ gridTemplateColumns: zoom === 'out' ? 'minmax(12rem, 1fr) minmax(12rem, 1fr) minmax(18rem, 2fr)' : `repeat(${stages.length}, minmax(8.5rem, 1fr))` }">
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
        <div v-if="stage === 'header'" class="band" :style="place(stage, cell)">
          <span class="kind">{{ texts.stages.idea }}</span>
          <button
            v-if="cell.kind === 'node'"
            type="button"
            class="node header"
            :class="{ faint: faint(cell.node.id), picked: selected === cell.node.id, fog: unexplored(cell.node) }"
            :data-id="cell.node.id"
            :tabindex="tabStop === cell.node.id ? 0 : -1"
            :aria-label="label(cell.node)"
            :aria-pressed="selected === cell.node.id"
            @click="selected = selected === cell.node.id ? undefined : cell.node.id"
            @focus="focused = cell.node.id"
          >
            <span class="name">{{ cell.node.title }}</span>
            <span class="facts">{{ word(cell.node) }}</span>
          </button>
          <span v-else-if="cell.kind === 'lane'" class="lane-title">{{ cell.title }}</span>
        </div>
        <button
          v-else-if="cell.kind === 'node'"
          type="button"
          class="node"
          :class="[cell.node.stage, tone(cell.node), { faint: faint(cell.node.id), picked: selected === cell.node.id, stale: cell.node.stage === 'pr' && cell.node.stale, fog: unexplored(cell.node) }]"
          :style="{ ...place(stage, cell), '--depth': cell.depth }"
          :data-id="cell.node.id"
          :tabindex="tabStop === cell.node.id ? 0 : -1"
          :aria-label="label(cell.node)"
          :aria-pressed="selected === cell.node.id"
          @click="selected = selected === cell.node.id ? undefined : cell.node.id"
          @focus="focused = cell.node.id"
        >
          <span class="name">
            <span v-if="cell.node.stage === 'ticket' || cell.node.stage === 'pr'" class="number">#{{ cell.node.number }}</span>
            <span v-if="cell.node.stage === 'session' && cell.node.from" class="from" aria-hidden="true">↳</span>
            <template v-if="cell.node.stage === 'worktree'">
              <template v-for="(part, i) in branchParts(cell.node.title)" :key="i"><span class="part">{{ part }}</span><wbr /></template>
            </template>
            <template v-else>{{ cell.node.title }}</template>
          </span>
          <span class="facts">
            <span v-if="word(cell.node)" class="status-label">
              <span v-if="tone(cell.node)" class="status-dot" />{{ word(cell.node) }}
            </span>
            <template v-if="cell.node.stage === 'session'">
              <span>{{ texts.provider[cell.node.provider] }}</span>
              <span v-if="cell.node.from">{{ cell.node.from.how === 'fork' ? texts.fork : texts.started }}</span>
              <span v-if="cell.node.automatic">{{ texts.automatic }}</span>
              <span v-if="cell.node.agent" class="agent">{{ cell.node.agent }}</span>
              <span v-if="cell.node.subagents">{{ texts.subagents(cell.node.subagents) }}</span>
            </template>
            <span v-if="cell.node.stage === 'pr'">{{ texts.asOf(cell.node.asOf) }}</span>
          </span>
        </button>
        <div v-else-if="cell.kind === 'folded'" class="folded" :style="place(stage, cell)">
          {{ texts.folded(cell.count) }}
        </div>
        <div v-else-if="cell.kind === 'summary'" class="summary" :style="place(stage, cell)">
          <span>{{ texts.summary.tickets(summary(cell.feature.id).tickets) }}</span>
          <span v-if="summary(cell.feature.id).sessions.length">{{ texts.summary.sessions(summary(cell.feature.id).sessions.length) }}</span>
          <span v-if="summary(cell.feature.id).prs">{{ texts.summary.prs(summary(cell.feature.id).prs) }}</span>
          <span v-if="running(cell.feature.id)" class="status-label status-running"
            ><span class="status-dot" />{{ running(cell.feature.id) }} {{ m().status.sessionCount.running(running(cell.feature.id)) }}</span
          >
          <span v-if="folded[cell.feature.id]">{{ texts.folded(folded[cell.feature.id] ?? 0) }}</span>
        </div>
        <div v-else-if="cell.kind === 'more'" class="folded more" :style="place(stage, cell)">
          {{ [cell.hidden ? texts.more(cell.hidden) : '', cell.ended ? texts.endedSessions(cell.ended) : ''].filter(Boolean).join(' · ') }}
        </div>
        <div v-else-if="cell.kind === 'lane'" class="lane-title" :style="place(stage, cell)">{{ cell.title }}</div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.map-grid {
  /* Höhe der Spaltenköpfe und, in Nah, des Kopfs der Bahn: so weit halten stehende Karten Abstand nach oben. */
  --head: 30px;
  --band: 38px;
  --stick: var(--head);
  position: relative;
  display: grid;
  grid-auto-rows: minmax(2.75rem, auto);
  column-gap: 22px;
  row-gap: 6px;
  min-width: min-content;
  padding-bottom: var(--overview-space, 24px);
}

.map-grid.in {
  --stick: calc(var(--head) + var(--band));
}

.map-cells {
  display: contents;
}

.stage-head {
  position: sticky;
  top: 0;
  z-index: 4;
  grid-row: 1;
  height: var(--head);
  padding: 6px 0;
  color: var(--muted);
  font-size: var(--text-m);
  background: var(--base);
  border-bottom: 1px solid var(--line);
}

.lane {
  border-top: 1px solid var(--line);
  margin-top: -3px;
  pointer-events: none;
}

.lane.first {
  border-top: 0;
}

.edges {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

.edges path {
  fill: none;
  stroke: var(--line-accent);
  stroke-width: 1.5;
}

/* Kopf der Bahn in Nah: ein Band über alle Spalten, kein Kasten; bleibt oben stehen, solange die Bahn zu sehen ist. */
.band {
  position: sticky;
  top: var(--head);
  z-index: 3;
  display: flex;
  align-items: center;
  align-self: start;
  gap: 10px;
  min-width: 0;
  height: var(--band);
  padding-top: 8px;
  background: var(--base);
}

.band .kind {
  flex: none;
  color: var(--muted);
  font-size: var(--text-m);
}

.band .node {
  align-self: center;
}

.band .node,
.band .name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.band .facts {
  flex: none;
}

.node {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-self: start;
  gap: 3px;
  min-width: 0;
  margin-inline-start: calc(var(--depth, 0) * 14px);
  padding: 6px 9px;
  color: var(--text);
  text-align: start;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  font: inherit;
  cursor: pointer;
}

.node:hover {
  border-color: var(--line-hover);
}

/* Was einen Bereich trägt, bleibt beim Bildlauf oben in diesem Bereich stehen. */
.node.idea,
.node.feature,
.node.ticket {
  position: sticky;
  top: calc(var(--stick) + 4px);
  z-index: 2;
}

.node.idea,
.node.feature {
  font-weight: 600;
}

/* Eine Form je Art: Ticket eckiger, Session runder, Worktree ohne Fläche mit Branch in Mono, Pull Request mit Nummer. */
.node.ticket,
.node.pr {
  border-radius: var(--radius-s);
}

.node.session {
  border-radius: var(--radius-l);
}

.node.worktree {
  background: transparent;
}

.node.worktree .name {
  font-family: var(--mono);
  font-size: var(--text-m);
}

.part {
  white-space: nowrap;
}

.node.picked {
  background: var(--selected);
  border-color: var(--line-accent);
}

.node.status-needs-you,
.node.picked.status-needs-you {
  border-color: var(--amber-line-strong);
}

.node.header {
  flex-direction: row;
  align-items: baseline;
  gap: 12px;
  padding: 2px 6px;
  font-weight: 700;
  background: transparent;
  border-color: transparent;
}

.node.header:hover {
  border-color: var(--line-hover);
}

.node.header.picked {
  background: var(--selected);
}

/* Unerkundet: eine Idee ohne Feature, gestrichelt und leiser (Entscheidung 22). */
.node.fog {
  color: var(--muted);
  background: transparent;
  border-style: dashed;
}

.node.header.fog {
  border-color: var(--line);
}

/* Alte Daten (Stand vor der letzten Abfrage): leiser, mit Uhrzeit als Wort. */
.node.stale {
  color: var(--muted);
  background: transparent;
}

.node.faint {
  opacity: 0.86;
}

/* Was dich braucht, bleibt auch neben einer Auswahl lesbar. */
.node.faint.status-needs-you {
  opacity: 0.9;
}

@media (prefers-reduced-motion: no-preference) {
  .node {
    transition: opacity 120ms ease-out;
  }
}

.name {
  overflow-wrap: break-word;
}

.number,
.from {
  margin-inline-end: 4px;
  color: var(--muted);
  font-weight: 400;
}

.number {
  font-family: var(--mono);
  font-size: var(--text-m);
}

.facts {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
  color: var(--muted);
  font-size: var(--text-m);
  font-weight: 400;
}

.agent {
  padding: 0 5px;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}

.folded,
.lane-title {
  align-self: start;
  padding: 6px 9px;
  color: var(--muted);
}

.band .lane-title {
  padding: 2px 6px;
  font-weight: 700;
}

.more {
  font-size: var(--text-m);
}

.dropped {
  padding: 10px 9px;
  color: var(--muted);
  border-top: 1px solid var(--line);
}

.folded {
  border: 1px dashed var(--line);
  border-radius: var(--radius-m);
}

.summary {
  display: flex;
  flex-wrap: wrap;
  align-self: start;
  gap: 2px 12px;
  padding: 6px 0;
  color: var(--muted);
  font-size: var(--text-m);
}
.map-grid.out {
  min-width: 0;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.4fr) !important;
}
.map-grid.out .summary { min-width: 0; overflow-wrap: anywhere; }
</style>
