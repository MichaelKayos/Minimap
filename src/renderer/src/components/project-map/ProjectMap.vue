<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount, nextTick, useTemplateRef } from 'vue'
import { m } from '../../composables/use-i18n'
import { usePageHeading } from '../../composables/use-page-heading'
import { useProjectMapMessages } from '../../composables/use-project-map-messages'
import { useProjectMapStore } from '../../stores/project-map'
import { indexMap, layoutMap, lineage } from '../../project-map/layout'
import type { MapNode, MapSessionStatus } from '../../../../shared/project-map'
import MapActions from './MapActions.vue'
import MapDetails from './MapDetails.vue'
import MapGrid from './MapGrid.vue'
import MapList from './MapList.vue'
import MapOverview from './MapOverview.vue'

const props = defineProps<{ hidden?: boolean | undefined; gap?: string | undefined; days?: number | undefined }>()
const emit = defineEmits<{ studio: [node: MapNode]; open: [node: MapNode]; selected: [node: MapNode | undefined] }>()
const list = defineModel<boolean>('list', { default: false })
const overview = defineModel<boolean>('overview', { default: true })
const zoom = ref<'in' | 'out'>('out')
const older = ref(false)
const t = useProjectMapMessages()
const store = useProjectMapStore()
store.reset()
const heading = useTemplateRef('heading')
usePageHeading(heading)
const index = computed(() => indexMap(store.data))
const selected = ref<string>()
const node = computed(() => (selected.value ? index.value.byId.get(selected.value) : undefined))
const layout = computed(() => layoutMap(index.value, store.data, zoom.value, t.value.withoutIdea, selected.value))
const waiting = computed(() => store.data.nodes.filter((n) => n.stage === 'session' && n.status === 'needs-you'))
const related = computed(() => {
  if (!selected.value) return undefined
  const { origin, result } = lineage(index.value, selected.value)
  return new Set([selected.value, ...origin.map((n) => n.id), ...result.map((n) => n.id)])
})
const sessionWord = (status: MapSessionStatus) => m().status.session[status]
const scroller = ref<HTMLElement>()
const opener = ref<HTMLButtonElement>()
const overviewSpace = ref(24)
const showOverview = computed(() => !list.value && !!store.data.nodes.length)
const synthetic = computed(() => node.value?.id.startsWith('group:'))
const canOpen = computed(
  () =>
    node.value && !synthetic.value && node.value.stage !== 'idea' && (node.value.stage !== 'pr' || !!node.value.path)
)
const product = computed(() => !synthetic.value && (node.value?.stage === 'feature' || node.value?.stage === 'ticket'))
const empty = computed(() => !store.data.nodes.length)
const status = computed(() => (store.state === 'ready' ? t.value.empty : t.value[store.state]))
function refresh() {
  if (props.hidden) store.hide()
  else void store.show(older.value ? 0 : (props.days ?? 30))
}
watch([() => props.hidden, () => props.days, older], refresh, { immediate: true })
onBeforeUnmount(() => store.reset())
watch(
  () => node.value?.id,
  () => emit('selected', node.value)
)
function deep() {
  return node.value && node.value.stage !== 'feature' && node.value.stage !== 'idea'
}
function fitSelection() {
  if (list.value) return
  if (deep()) zoom.value = 'in'
  if (selected.value)
    void nextTick(() =>
      scroller.value
        ?.querySelector<HTMLElement>('[data-id="' + CSS.escape(selected.value ?? '') + '"]')
        ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
    )
}
watch(list, fitSelection)
watch(selected, fitSelection)
function changeZoom(value: 'in' | 'out') {
  if (value === 'out' && deep() && selected.value)
    selected.value = lineage(index.value, selected.value).origin.find((item) => item.stage === 'feature')?.id
  zoom.value = value
  list.value = false
}
function restoreFocus() {
  void nextTick(() => (opener.value ?? heading.value)?.focus({ preventScroll: true }))
}
function focusNode(id: string) {
  selected.value = id
  void nextTick(() => {
    const el = scroller.value?.querySelector<HTMLElement>('[data-id="' + CSS.escape(id) + '"]')
    el?.focus()
  })
}
defineExpose({ restoreFocus, focusNode })
function nextWaiting() {
  const items = waiting.value
  const at = items.findIndex((n) => n.id === selected.value)
  const next = items[(at + 1) % items.length]
  if (!next) return
  zoom.value = 'in'
  focusNode(next.id)
}
function modified(event: KeyboardEvent) {
  return event.ctrlKey || event.metaKey || event.altKey || event.isComposing
}
function onKey(event: KeyboardEvent) {
  if (modified(event)) return
  if (event.key === '+' || event.key === '=') changeZoom('in')
  else if (event.key === '-') changeZoom('out')
  else if (event.key === 'Escape') selected.value = undefined
  else if (event.key.toLowerCase() === 'n') nextWaiting()
  else return
  event.preventDefault()
}
function open() {
  if (node.value && canOpen.value) emit('open', node.value)
}
function openAt(event: MouseEvent) {
  const id = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-id]')?.dataset['id'] : undefined
  if (!id) return
  selected.value = id
  open()
}
function studio() {
  if (node.value) emit('studio', node.value)
}
</script>
<template>
  <section class="project-map page" aria-labelledby="project-map-title" @keydown="onKey">
    <header>
      <div class="title-row">
        <h1 id="project-map-title" ref="heading" tabindex="-1" class="page-title">{{ t.title }}</h1>
        <MapActions
          v-model:list="list"
          :zoom="zoom"
          @update:zoom="changeZoom"
          v-model:older="older"
          :count="waiting.length"
          @next="nextWaiting"
        />
      </div>
    </header>
    <div class="map-body">
      <div
        ref="scroller"
        class="body map-scroll"
        :style="{ '--overview-space': overviewSpace + 'px' }"
        @dblclick="openAt"
      >
        <p v-if="empty" class="notice" role="status">
          {{ status }}
          <button v-if="store.state === 'failed'" type="button" class="button" @click="refresh">{{ t.refresh }}</button>
        </p>
        <MapList
          v-else-if="list"
          v-model:selected="selected"
          :index="index"
          :data="store.data"
          :texts="t"
          :session-word="sessionWord"
        />
        <MapGrid
          v-else
          v-model:selected="selected"
          :index="index"
          :layout="layout"
          :folded="store.data.folded"
          :related="related"
          :zoom="zoom"
          :texts="t"
          :session-word="sessionWord"
        />
      </div>
      <MapDetails v-if="node" v-model:selected="selected" :index="index" :texts="t" :session-word="sessionWord">
        <button v-if="canOpen" type="button" class="button primary" @click="open">{{ t.details.open }}</button>
        <button v-if="product" ref="opener" type="button" class="button" @click="studio">{{ t.product }}</button>
        <span v-if="gap" role="status">{{ gap }}</span>
      </MapDetails>
      <MapOverview
        v-if="showOverview"
        v-model:visible="overview"
        :index="index"
        :layout="layout"
        :scroller="scroller"
        :texts="t"
        @space="overviewSpace = $event"
      />
    </div>
  </section>
</template>
<style scoped>
.project-map {
  height: 100%;
  display: flex;
  flex-direction: column;
  container-type: inline-size;
  min-width: 0;
  min-height: 0;
  flex: 1;
}
.title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}
.map-body {
  position: relative;
  display: flex;
  flex: 1;
  min-height: 0;
}
.map-scroll {
  flex: 1;
  min-width: 0;
  padding: 0 var(--page-inline);
  overflow: auto;
}
@container (max-width:760px) {
  .map-body {
    flex-direction: column;
  }
  .map-scroll {
    min-height: 0;
  }
}
</style>
