<script setup lang="ts">
/**
 * Der Gesprächsbaum als Mindmap (remote-control/71): Jeder Knoten ist ein Chat mit Titel, Kernaussage und Stand. Sie
 * wächst nach rechts und rollt in beide Richtungen. Ausgewählte Zweige werden zu einem Konzept und mit ihm zum Pull Request.
 */
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { Merge } from '@lucide/vue'
import type { RemoteRow } from '../../../../../shared/remote'
import { MAX_ORIGINS } from '../../../../../shared/sessions/native-branch'
import type { StartProblem } from '../../api/starts'
import { useConnection } from '../../composables/use-connection'
import { useRemoteText } from '../../composables/use-remote-text'
import type { useTreeStart } from '../../composables/use-tree-start'
import PhoneComposer from '../composer/PhoneComposer.vue'
import { mindmap, NODE } from '../../sessions/mindmap'
import { startProblemText } from '../../start/start-choice'
import { nodesOf, pathTo, treeOf } from '../../sessions/tree'
import BranchSpot from './BranchSpot.vue'
import MapNode from './MapNode.vue'
import ScreenDock from '../frame/ScreenDock.vue'
import ScreenHeader from '../frame/ScreenHeader.vue'
import ScreenNote from '../frame/ScreenNote.vue'
import ScreenNotice from '../frame/ScreenNotice.vue'
import ScreenView from '../frame/ScreenView.vue'

/** Rand der Karte. */
const EDGE = 16

const props = defineProps<{
  /** Der Chat, bei dem die Karte steht. */
  session: RemoteRow
  rows: readonly RemoteRow[] | undefined
  begin: ReturnType<typeof useTreeStart>
  starting: boolean
  problem: StartProblem | undefined
}>()
const emit = defineEmits<{ back: []; open: [row: RemoteRow] }>()
/** Der Gedanke oder Auftrag im Eingabefeld. */
const text = defineModel<string>({ required: true })
const t = useRemoteText()
const { online, device } = useConnection()
const tree = computed(() => treeOf(props.rows ?? [], props.session.id))
const members = computed(() => tree.value?.members ?? [props.session])
const map = computed(() => mindmap(nodesOf(members.value)))
const titleOf = (id: string): string => members.value.find((row) => row.id === id)?.title ?? ''
const nodes = computed(() =>
  map.value.places.flatMap((place) => {
    const row = members.value.find(({ id }) => id === place.id)
    const from = map.value.lines.filter(({ to }) => to === place.id).map((line) => titleOf(line.from))
    return row ? [{ ...place, row, from }] : []
  })
)
/** Der Weg vom Anfang bis hierher ist hervorgehoben. */
const path = computed(() => pathTo(members.value, props.session.id))
const picking = ref(false)
const picked = ref<ReadonlySet<string>>(new Set())
const chosen = computed(() => members.value.filter(({ id }) => picked.value.has(id)))
const alone = computed(() => members.value.length === 1)
const locked = computed(() => props.starting || !online.value)

const area = useTemplateRef('area')
onMounted(() => {
  const here = nodes.value.find(({ id }) => id === props.session.id)
  if (!here || !area.value) return
  area.value.scrollLeft = here.x + NODE.width / 2 + EDGE - area.value.clientWidth / 2
  area.value.scrollTop = here.y + NODE.height / 2 + EDGE - area.value.clientHeight / 2
})

/** Ein Chat ohne Zweige ist schon die Auswahl. */
function pick(on: boolean): void {
  picking.value = on
  picked.value = new Set(on && alone.value ? [props.session.id] : [])
}
function tap(row: RemoteRow): void {
  if (!picking.value) return emit('open', row)
  const next = new Set(picked.value)
  if (!next.delete(row.id) && next.size < MAX_ORIGINS) next.add(row.id)
  picked.value = next
}
/** Mit der Tastatur steht der erreichte Chat ganz im Bild. */
function show({ target }: FocusEvent): void {
  if (target instanceof HTMLElement && target.matches('.node:focus-visible')) {
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
}
function submit(): void {
  if (!picking.value) {
    void props.begin(props.session, { branches: [{ session: props.session.id }], prompt: text.value.trim() })
    return
  }
  const branches = chosen.value.map(({ id }) => ({ session: id }))
  const prompt = text.value.trim() || t.value.tree.conceptOf((tree.value?.root ?? props.session).title)
  void props.begin(props.session, { branches, prompt, concept: true })
}
const field = computed(() => {
  const { tree: words, branchOff } = t.value
  if (!picking.value) {
    return { label: words.thought, action: branchOff, ready: !!text.value.trim() }
  }
  const count = chosen.value.length
  const label = count === MAX_ORIGINS ? words.most(count) : count ? words.task : words.pick
  return { label, action: words.concept(count), ready: count > 0 }
})
</script>

<template>
  <ScreenView>
    <template #header>
      <ScreenHeader :title="(tree?.root ?? session).title" @back="$emit('back')">
        <span>{{ t.tree.chats(members.length) }}</span>
        <template v-if="picking" #end>
          <button type="button" class="button cancel" @click="pick(false)">{{ t.cancel }}</button>
        </template>
      </ScreenHeader>
    </template>
    <div ref="area" class="area" tabindex="0" role="region" :aria-label="t.tree.map" @focusin="show">
      <div class="map" :style="{ width: `${map.width}px`, height: `${map.height}px` }">
        <svg :width="map.width" :height="map.height" fill="none" aria-hidden="true">
          <path
            v-for="line in map.lines"
            :key="`${line.from} ${line.to}`"
            :d="line.path"
            :class="{ here: path.has(line.from) && path.has(line.to) }"
          />
        </svg>
        <MapNode
          v-for="{ row, from, x, y } in nodes"
          :key="row.id"
          :row="row"
          :from="from"
          :here="row.id === session.id"
          :picked="picking ? picked.has(row.id) : undefined"
          :style="{ left: `${x}px`, top: `${y}px`, width: `${NODE.width}px`, height: `${NODE.height}px` }"
          @tap="tap(row)"
        />
      </div>
    </div>
    <button v-if="device.start && !picking" type="button" class="button merge" @click="pick(true)">
      <Merge :size="18" aria-hidden="true" />{{ alone ? t.tree.concept(0) : t.tree.merge }}
    </button>
    <template #footer>
      <ScreenNotice alert :text="problem && startProblemText(problem, t)" />
      <ScreenNote v-if="starting" role="status">{{ t.starting }}</ScreenNote>
      <ScreenDock v-if="device.start">
        <PhoneComposer
          v-model="text"
          :label="field.label"
          :placeholder="field.label"
          :action="field.action"
          labelled
          :ready="field.ready"
          :locked="locked"
          rests
          @send="submit"
        >
          <template v-if="!picking" #place><BranchSpot :text="t.tree.after(session.title)" /></template>
        </PhoneComposer>
      </ScreenDock>
    </template>
  </ScreenView>
</template>

<style scoped>
.cancel {
  padding-inline: 14px;
  font-size: var(--text-m);
}

/* Schwebt über der Karte, in Reichweite des Daumens. */
.merge {
  position: absolute;
  right: 12px;
  bottom: 8px;
  display: inline-flex;
  gap: 8px;
  align-items: center;
  background: var(--surface);
  border-color: var(--line-strong);
}

.area {
  display: flex;
  flex: 1;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
}

.map {
  position: relative;
  flex: none;
  box-sizing: content-box;
  margin: auto;
  padding: 16px 16px 64px;
}

.map > svg {
  position: absolute;
  top: 16px;
  left: 16px;
  overflow: visible;
}

path {
  stroke: var(--line-strong);
  stroke-width: 1.5;
}

path.here {
  stroke: var(--accent);
  stroke-width: 2;
}
</style>
