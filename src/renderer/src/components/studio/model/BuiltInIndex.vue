<script setup lang="ts">
import { computed, ref, shallowRef, watch, onBeforeUnmount } from 'vue'
import type { WorkflowListing } from '../../../../../shared/contract/workflows'
import type { ObjectEntry, ObjectField, ObjectType } from '../../../../../shared/studio/ecs-objects'
import { api } from '../../../app/api'
import { useDomEvent } from '../../../composables/use-dom-event'
import { useObjectMessages } from '../../../composables/use-object-messages'
import { useBrowserMarkingStore } from '../../../stores/browser-marking'
import { useStudioAnchoringStore } from '../../../stores/studio-anchoring'
import { useStudioNotesStore } from '../../../stores/studio-notes'
import { useEnvironmentStore } from '../../../stores/environment'
import { useWorkflowsStore } from '../../../stores/workflows'
import { noteMarkers } from '../../../studio/notes'
import ObjectIndex from './ObjectIndex.vue'

const props = defineProps<{ type: 'studio:marker' | 'studio:workflow'; environment?: string | undefined }>()
const env = useEnvironmentStore()
const notes = useStudioNotesStore()
const marking = useBrowserMarkingStore()
const anchoring = useStudioAnchoringStore()
const workflows = useWorkflowsStore()
const t = useObjectMessages()
const project = computed(() =>
  props.environment && env.environment?.path === props.environment ? props.environment : undefined
)
const workflow = computed(() => props.type === 'studio:workflow')
const listing = shallowRef<WorkflowListing['items']>([])
const state = ref<'ready' | 'loading' | 'hidden'>('ready')
let generation = 0
async function refresh() {
  const ticket = ++generation
  listing.value = []
  state.value = 'ready'
  if (!project.value || !workflow.value) return
  state.value = 'loading'
  const result = await api.workflows.list().catch(() => undefined)
  if (ticket !== generation) return
  if (!result || 'reason' in result) {
    state.value = 'hidden'
    return
  }
  listing.value = result.items
  state.value = 'ready'
}
watch([project, workflow, () => workflows.listing], refresh, { immediate: true, flush: 'sync' })
useDomEvent('window', 'focus', () => void refresh())
onBeforeUnmount(() => {
  generation++
  listing.value = []
})

function field(id: string, title: string): ObjectField {
  return { id, title, kind: 'text', required: false, target: '' }
}
const schema = computed<ObjectType>(() => ({
  id: props.type,
  title: workflow.value ? t.value.workflow : t.value.marker,
  fields: workflow.value
    ? [field('nodes', t.value.nodes), field('connections', t.value.connections)]
    : [field('review', t.value.formats.status)]
}))

// Dieselbe Sicht wie auf der eingefrorenen Seite. Weder Kommentare noch
// Adressen, Selektoren oder die Nummern verdeckter Rückmeldungen übernehmen.
const markers = computed<ObjectEntry[]>(() => {
  const page = marking.page
  if (!project.value || !page) return []
  const visible = noteMarkers(
    notes.visible,
    notes.numbers,
    { ...notes.place, viewport: page.viewport, scroll: page.scroll },
    anchoring.markers
  )
  const byId = new Map(notes.visible.map((note) => [note.id, note]))
  return visible.flatMap((marker, index) => {
    const note = byId.get(marker.id)
    if (note?.kind !== 'editable') return []
    return [
      {
        id: marker.id,
        type: props.type,
        title: t.value.marker + ' ' + (index + 1),
        revision: note.revision,
        values: { review: marker.review ? t.value.review : t.value.open }
      }
    ]
  })
})
const entries = computed<ObjectEntry[]>(() =>
  workflow.value
    ? listing.value.map((item) => ({
        id: item.file,
        type: props.type,
        title: item.name,
        revision: 0,
        values: { nodes: String(item.preview.nodes.length), connections: String(item.preview.flows.length) }
      }))
    : markers.value
)
const revisions = computed(() => new Map(listing.value.map((item) => [item.file, item.revision])))
const allowed = computed(() => entries.value.map((row) => row.id))
const data = computed(() => ({ types: [schema.value], entries: entries.value }))
</script>
<template>
  <section v-if="project" class="objects">
    <button v-if="workflow" type="button" class="text-button" @click="refresh">{{ t.refresh }}</button>
    <p v-if="state !== 'ready'" role="status">{{ t[state] }}</p>
    <ObjectIndex v-else :key="type" :type="schema" :data="data" :allowed="allowed" :display-revision="revisions" />
  </section>
</template>
<style scoped src="./object-controls.css"></style>
