<script setup lang="ts">
// Die Karte als Liste (projektkarte/04): derselbe Inhalt als Baumtabelle (role="treegrid") mit derselben Auswahl. Idee ›
// Feature › Ticket › Session › abgezweigte Session; Worktree und Pull Request als Spalten der Session. Ein Tabstopp:
// hoch und runter durch die Zeilen, rechts auf- oder hinein, links zu oder hinaus, Enter wählt.
import { computed, nextTick, ref } from 'vue'
import type { MapData, MapNode, SessionNode, SessionStatus } from './daten'
import { lanesOf, sessionTree, statusTone, statusWord, type Index } from './karte'
import type { MapTexts } from './texte'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'

const props = defineProps<{ index: Index; data: MapData; texts: MapTexts; sessionWord: (status: SessionStatus) => string }>()
const selected = defineModel<string | undefined>('selected')
const table = ref<HTMLElement>()
const collapsed = ref(new Set<string>())
const focused = ref<string>()

interface Row {
  id: string
  node?: MapNode | undefined
  title: string
  level: number
  parent?: string | undefined
  children: boolean
}

/** Alle Zeilen in Baumfolge; eingeklappte Teile fehlen. */
const rows = computed<Row[]>(() => {
  const out: Row[] = []
  const open = (id: string): boolean => !collapsed.value.has(id)
  for (const lane of lanesOf(props.index)) {
    out.push({ id: lane.id, node: lane.idea, title: lane.idea?.title ?? props.texts.withoutIdea, level: 1, children: lane.features.length > 0 })
    if (!open(lane.id)) continue
    for (const feature of lane.features) {
      const tickets = props.index.ticketsOf.get(feature.id) ?? []
      out.push({ id: feature.id, node: feature, title: feature.title, level: 2, parent: lane.id, children: tickets.length > 0 })
      if (!open(feature.id)) continue
      for (const ticket of tickets) {
        const tree = sessionTree(props.index, ticket.id)
        out.push({ id: ticket.id, node: ticket, title: `#${ticket.number} ${ticket.title}`, level: 3, parent: feature.id, children: tree.length > 0 })
        if (!open(ticket.id)) continue
        const hidden = new Set<string>()
        for (const { session, depth } of tree) {
          const parent = session.from?.session ?? ticket.id
          if (hidden.has(parent)) {
            hidden.add(session.id)
            continue
          }
          const kids = props.index.childrenOf.get(session.id)?.length ?? 0
          out.push({ id: session.id, node: session, title: session.title, level: 4 + depth, parent, children: kids > 0 })
          if (!open(session.id)) hidden.add(session.id)
        }
      }
    }
  }
  return out
})

const tabStop = computed(() => focused.value ?? selected.value ?? rows.value[0]?.id)
const word = (node: MapNode | undefined): string => (node ? statusWord(node, props.texts, props.sessionWord, props.index) : '')
const tone = (node: MapNode | undefined): string | undefined => (node ? statusTone(node, props.index) : undefined)
const worktreeOf = (session: SessionNode) => props.index.worktreeOf.get(session.id)
const prOf = (session: SessionNode) => {
  const worktree = worktreeOf(session)
  return worktree ? props.index.prOf.get(worktree.id) : undefined
}

function toggle(id: string, open: boolean): void {
  const next = new Set(collapsed.value)
  if (open) next.delete(id)
  else next.add(id)
  collapsed.value = next
}

function move(id: string): void {
  focused.value = id
  void nextTick(() => table.value?.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`)?.focus())
}

function onKey(event: KeyboardEvent): void {
  const list = rows.value
  const at = list.findIndex((row) => row.id === tabStop.value)
  const row = list[at]
  if (!row) return
  const keys: Record<string, () => void> = {
    ArrowDown: () => list[at + 1] && move(list[at + 1]!.id),
    ArrowUp: () => list[at - 1] && move(list[at - 1]!.id),
    Home: () => list[0] && move(list[0].id),
    End: () => list.at(-1) && move(list.at(-1)!.id),
    ArrowRight: () => (row.children && collapsed.value.has(row.id) ? toggle(row.id, true) : list[at + 1]?.parent === row.id && move(list[at + 1]!.id)),
    ArrowLeft: () => (row.children && !collapsed.value.has(row.id) ? toggle(row.id, false) : row.parent && move(row.parent)),
    Enter: () => (selected.value = row.node?.id),
    ' ': () => (selected.value = row.node?.id)
  }
  const action = keys[event.key]
  if (!action) return
  event.preventDefault()
  action()
}
</script>

<template>
  <table ref="table" class="map-list" role="treegrid" :aria-label="texts.title" @keydown="onKey">
    <thead>
      <tr>
        <th>{{ texts.list.name }}</th>
        <th>{{ texts.list.kind }}</th>
        <th>{{ texts.list.status }}</th>
        <th>{{ texts.list.provider }}</th>
        <th>{{ texts.stages.worktree }}</th>
        <th>{{ texts.stages.pr }}</th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="row in rows"
        :key="row.id"
        :data-row="row.id"
        :class="{ picked: selected === row.node?.id && !!row.node }"
        :tabindex="tabStop === row.id ? 0 : -1"
        :aria-level="row.level"
        :aria-expanded="row.children ? !collapsed.has(row.id) : undefined"
        :aria-selected="selected === row.node?.id && !!row.node"
        @click="selected = row.node?.id"
        @focus="focused = row.id"
      >
        <td class="name" :style="{ paddingInlineStart: `${(row.level - 1) * 16 + 6}px` }">
          <button
            v-if="row.children"
            type="button"
            class="twist"
            tabindex="-1"
            :aria-hidden="true"
            @click.stop="toggle(row.id, collapsed.has(row.id))"
          >
            <AppIcon :name="collapsed.has(row.id) ? 'right' : 'down'" class="small" />
          </button>
          <span v-else class="twist" />
          <span v-if="row.node?.stage === 'session' && row.node.from" class="from" aria-hidden="true">↳</span>
          <span>{{ row.title }}</span>
          <span v-if="row.node?.stage === 'session' && row.node.from" class="muted">
            · {{ row.node.from.how === 'fork' ? texts.fork : texts.started }}
          </span>
          <span v-if="row.node?.stage === 'feature' && data.folded[row.node.id]" class="muted">
            · {{ texts.folded(data.folded[row.node.id] ?? 0) }}
          </span>
        </td>
        <td class="muted">{{ row.node ? texts.stages[row.node.stage] : texts.stages.idea }}</td>
        <td>
          <span v-if="word(row.node)" class="status-label" :class="tone(row.node)">
            <span v-if="tone(row.node)" class="status-dot" />{{ word(row.node) }}
          </span>
        </td>
        <td class="muted">
          <template v-if="row.node?.stage === 'session'">
            {{ texts.provider[row.node.provider] }}<template v-if="row.node.agent"> · {{ row.node.agent }}</template>
          </template>
        </td>
        <td class="muted cut">
          <template v-if="row.node?.stage === 'session' && worktreeOf(row.node)">
            {{ worktreeOf(row.node)?.title }} · {{ word(worktreeOf(row.node)) }}
          </template>
        </td>
        <td class="muted cut">
          <template v-if="row.node?.stage === 'session' && prOf(row.node)">
            #{{ prOf(row.node)?.number }} {{ word(prOf(row.node)) }} · {{ texts.asOf(prOf(row.node)?.asOf ?? '') }}
          </template>
        </td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.map-list {
  width: 100%;
  border-collapse: collapse;
}

th {
  position: sticky;
  top: 0;
  padding: 6px;
  color: var(--muted);
  font-size: var(--text-m);
  font-weight: 500;
  text-align: start;
  background: var(--base);
  border-bottom: 1px solid var(--line);
}

td {
  padding: 5px 6px;
  border-bottom: 1px solid var(--line);
  white-space: nowrap;
}

tr {
  cursor: pointer;
}

tbody tr:hover {
  background: var(--hover);
}

tr.picked {
  background: var(--selected);
}

tr:focus-visible {
  outline: 2px solid var(--line-accent);
  outline-offset: -2px;
}

.name {
  min-width: 18rem;
  white-space: normal;
}

.twist {
  flex: none;
  display: inline-flex;
  vertical-align: middle;
  width: 16px;
  margin-inline-end: 4px;
  padding: 0;
  color: var(--muted);
  background: none;
  border: 0;
  font: inherit;
  cursor: pointer;
}

.muted {
  color: var(--muted);
}

.from {
  margin-inline-end: 4px;
  color: var(--muted);
}

.cut {
  max-width: 15rem;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
