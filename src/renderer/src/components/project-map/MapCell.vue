<script setup lang="ts">
import { numbered, timestamp, inherited, providerName } from '../../project-map/labels'
import { computed } from 'vue'
import { cellText } from '../../project-map/cell'
import { m } from '../../composables/use-i18n'
import type { MapNode, MapSessionStatus } from '../../../../shared/project-map'
import { featureSummary, spokenLabel, statusWord, statusTone, type Index, type Cell } from '../../project-map/layout'
import type { MapTexts } from '../../../../shared/i18n/de/project-map'
const props = defineProps<{
  cell: Cell
  header: boolean
  index: Index
  folded: Record<string, number>
  texts: MapTexts
  sessionWord: (status: MapSessionStatus) => string
  related: Set<string> | undefined
  tabStop: string | undefined
}>()
const emit = defineEmits<{ focusNode: [id: string] }>()
const selected = defineModel<string | undefined>('selected')
const node = computed(() => (props.cell.kind === 'node' ? props.cell.node : undefined))
const tabIndex = computed(() => (props.tabStop === node.value?.id ? 0 : -1))
function toggle() {
  selected.value = selected.value === node.value?.id ? undefined : node.value?.id
}
const label = (node: MapNode): string => spokenLabel(props.index, node, props.texts, props.sessionWord)
const word = (node: MapNode): string => statusWord(node, props.texts, props.sessionWord, props.index)
const tone = (node: MapNode): string | undefined => statusTone(node, props.index)
const faint = (id: string): boolean => !!props.related && !props.related.has(id)
function feature(id: string) {
  const { tickets, sessions, prs } = featureSummary(props.index, id)
  const running = sessions.filter((n) => n.status === 'running').length
  const folded = props.folded[id]
  const t = props.texts
  return [
    t.summary.tickets(tickets),
    sessions.length && t.summary.sessions(sessions.length),
    prs && t.summary.prs(prs),
    running && running + ' ' + m().status.sessionCount.running(running),
    folded && t.folded(folded)
  ]
    .filter(Boolean)
    .join(' · ')
}
const description = computed(() => cellText(props.cell, props.texts, feature))
const title = computed(() => {
  const row = node.value
  if (!row) return ''
  return row.stage === 'session' && row.from ? '↳ ' + row.title : numbered(row)
})
const facts = computed(() => {
  const row = node.value
  if (!row) return ''
  const t = props.texts
  if (row.stage === 'pr') return timestamp(row.asOf, t)
  if (row.stage !== 'session') return ''
  return [
    providerName(t, row.provider),
    row.from && inherited(t, row),
    row.automatic && t.automatic,
    row.agent,
    row.subagents && t.subagents(row.subagents)
  ]
    .filter(Boolean)
    .join(' · ')
})
const depth = computed(() => (props.cell.kind === 'node' ? props.cell.depth : 0))
const stale = computed(() => node.value?.stage === 'pr' && node.value.stale)
const unexplored = (node: MapNode): boolean =>
  node.stage === 'idea' && !props.index.features.some((f) => f.ideas.includes(node.id))
</script>
<template>
  <div v-if="header" class="band">
    <span class="kind">{{ texts.stages.idea }}</span>
    <button
      v-if="node"
      type="button"
      class="node header"
      :class="{ faint: faint(node.id), picked: selected === node.id, fog: unexplored(node) }"
      :data-id="node.id"
      :tabindex="tabIndex"
      :aria-label="label(node)"
      :aria-pressed="selected === node.id"
      @click="toggle"
      @focus="emit('focusNode', node.id)"
    >
      <span class="name">{{ node.title }}</span>
      <span class="facts">{{ word(node) }}</span>
    </button>
    <span v-else-if="cell.kind === 'lane'" class="lane-title">{{ cell.title }}</span>
  </div>
  <button
    v-else-if="node"
    type="button"
    class="node"
    :class="[
      node.stage,
      tone(node),
      {
        faint: faint(node.id),
        picked: selected === node.id,
        stale,
        fog: unexplored(node)
      }
    ]"
    :style="{ '--depth': depth }"
    :data-id="node.id"
    :tabindex="tabIndex"
    :aria-label="label(node)"
    :aria-pressed="selected === node.id"
    @click="toggle"
    @focus="emit('focusNode', node.id)"
  >
    <span class="name">{{ title }}</span>
    <span class="facts">{{ word(node) }}<span v-if="facts">{{ facts }}</span></span>
  </button>
  <div v-else :class="cell.kind">{{ description }}</div>
</template>
<style scoped src="./project-cell.css"></style>
