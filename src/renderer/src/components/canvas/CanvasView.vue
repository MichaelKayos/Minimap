<script setup lang="ts">
/**
 * Die Canvas-Datei einer Hälfte, bisher nur zum Ansehen. Der Zustand liegt in
 * `canvas/document.ts`; hier kommen Wächter, Dateiknoten und Markdown dazu und
 * Vue Flow zeichnet. Der Ausschnitt passt sich nur beim ersten Stand an.
 */
import { Background } from '@vue-flow/background'
import { VueFlow, useVueFlow } from '@vue-flow/core'
import '@vue-flow/core/dist/style.css'
import { computed, markRaw, onBeforeUnmount, onMounted, provide, shallowRef, watch } from 'vue'
import type { CanvasDoc } from '../../../../shared/canvas/model'
import type { PreviewSlot } from '../../../../shared/explorer'
import { MAX_CANVAS_FILES, type CanvasFilePreview } from '../../../../shared/contract/canvas'
import { api } from '../../app/api'
import { presetColor, type CanvasTheme } from '../../canvas/colors'
import { canvasContextKey, type CanvasContext } from '../../canvas/context'
import { createCanvasDocument, type CanvasMode } from '../../canvas/document'
import { createFirstFit, toFlow } from '../../canvas/flow'
import { currentLanguage, useMessages } from '../../i18n'
import type { RenderJob } from '../../preview/render-job'
import { createRenderer } from '../../preview/renderer'
import LoadingNotice from '../LoadingNotice.vue'
import CanvasEdge from './CanvasEdge.vue'
import CanvasMarkers from './CanvasMarkers.vue'
import CanvasNode from './CanvasNode.vue'

const props = defineProps<{
  path: string
  half: PreviewSlot
  /** Nur die aktive Hälfte reagiert auf die Tastatur (folgt mit dem Bearbeiten). */
  active: boolean
}>()
const emit = defineEmits<{ mode: [mode: CanvasMode] }>()

const t = useMessages()
/** Die App ist immer dunkel (`nativeTheme.themeSource`). */
const theme: CanvasTheme = 'dark'

/** Macht Kennungen je Ansicht eindeutig, auch wenn beide Hälften eine Canvas zeigen. */
const uid = `canvas-${Math.random().toString(36).slice(2, 10)}`

const canvas = createCanvasDocument({
  save: (text, baseHash, create) => api.canvas.save({ path: props.path, baseHash, text, create }),
  setTimer: (fn, ms) => {
    const id = setTimeout(fn, ms)
    return () => clearTimeout(id)
  }
})
watch(canvas.mode, (mode) => emit('mode', mode), { immediate: true })

const firstFit = createFirstFit()
const { fitView } = useVueFlow(uid)

const usable = computed(() => canvas.mode.value === 'edit' || canvas.mode.value === 'readOnly')

// --- Vue Flow ---
const nodeTypes = Object.fromEntries(
  (['text', 'file', 'link', 'group'] as const).map((type) => [type, markRaw(CanvasNode)])
)
const edgeTypes = { canvas: markRaw(CanvasEdge) }

const collapsed = computed(
  () => new Set((canvas.doc.value?.nodes ?? []).filter((n) => n.type === 'group' && n.collapsed).map((n) => n.id))
)
const flow = computed(() => toFlow(canvas.doc.value ?? { nodes: [], edges: [] }, { collapsed: collapsed.value }))
const markerColors = computed(() => {
  const colors = new Set<string | undefined>()
  for (const edge of canvas.doc.value?.edges ?? []) colors.add(presetColor(edge.color, theme))
  return [...colors]
})

// --- Dateiknoten ---
const files = shallowRef<Record<string, CanvasFilePreview>>({})
const images = shallowRef<Record<string, string>>({})
const imageSources = new Map<string, { data: Uint8Array; url: string }>()

/** Blob-Adressen für Bilder; sie ändern sich mit den Daten und werden freigegeben, sobald sie nicht mehr gelten. */
watch(files, (current) => {
  let changed = false
  for (const [path, entry] of imageSources) {
    const now = current[path]?.preview
    if (now?.kind === 'image' && now.data === entry.data) continue
    URL.revokeObjectURL(entry.url)
    imageSources.delete(path)
    changed = true
  }
  for (const [path, { preview }] of Object.entries(current)) {
    if (preview.kind !== 'image' || imageSources.has(path)) continue
    const blob = new Blob([preview.data as Uint8Array<ArrayBuffer>], { type: preview.mimeType })
    imageSources.set(path, { data: preview.data, url: URL.createObjectURL(blob) })
    changed = true
  }
  if (changed) images.value = Object.fromEntries([...imageSources].map(([path, entry]) => [path, entry.url]))
})

/** Die Pfade der sichtbaren Dateiknoten und Gruppenhintergründe, wie sie im Knoten stehen. */
function watchedPaths(doc: CanvasDoc | undefined): string[] {
  if (!doc) return []
  const hidden = new Set(flow.value.nodes.filter((n) => n.hidden).map((n) => n.id))
  const paths = new Set<string>()
  for (const n of doc.nodes) {
    if (hidden.has(n.id)) continue
    const path = n.type === 'file' ? n.file : n.type === 'group' ? n.background : undefined
    if (path) paths.add(path)
  }
  return [...paths].slice(0, MAX_CANVAS_FILES)
}
const watched = computed(() => watchedPaths(canvas.doc.value))
function sendWatched(): void {
  api.canvas.watchFiles({ slot: props.half, canvasPath: props.path, files: watched.value })
}
// Nach jedem `show` neu: Der Hauptprozess beendet damit die alte Beobachtung.
watch(
  () => watched.value.join('\n'),
  () => sendWatched()
)

// --- Markdown ---
const htmls = shallowRef<Record<string, string | undefined>>({})
const jobKeys = new WeakMap<RenderJob, string[]>()
const renderer = createRenderer((job, result) => {
  const keys = jobKeys.get(job)
  if (!keys) return
  // Ohne Ergebnis zeigt der Knoten den reinen Text.
  htmls.value = Object.fromEntries(keys.map((key, index) => [key, result.htmls?.[index]]))
})
/** Textknoten (`n:<id>`) und Markdown-Dateien (`f:<pfad>`) mit ihrem Quelltext. */
const sources = computed<[string, string][]>(() => {
  const entries = new Map<string, string>()
  for (const n of canvas.doc.value?.nodes ?? []) {
    if (n.type === 'text') entries.set(`n:${n.id}`, n.text ?? '')
    else if (n.type === 'file' && n.file && /\.(md|markdown)$/i.test(n.file)) {
      const preview = files.value[n.file]?.preview
      if (preview?.kind === 'text') entries.set(`f:${n.file}`, preview.text)
    }
  }
  return [...entries]
})
watch(
  () => `${currentLanguage()}|${JSON.stringify(sources.value)}`,
  () => {
    const keys = sources.value.map(([key]) => key)
    if (keys.length === 0) {
      htmls.value = {}
      return
    }
    const job: RenderJob = { kind: 'markdowns', texts: sources.value.map(([, text]) => text), uiLanguage: currentLanguage() }
    jobKeys.set(job, keys)
    renderer.render(job)
  },
  { immediate: true }
)

provide(canvasContextKey, {
  theme,
  uid,
  html: (key) => htmls.value[key],
  file: (path) => files.value[path]?.preview,
  resolved: (path) => files.value[path]?.path,
  image: (path) => images.value[path],
  openFile: (path) => void api.preview.openFile(path).catch(() => undefined)
} satisfies CanvasContext)

// --- Wächter ---
const unsubscribe: (() => void)[] = []
onMounted(() => {
  unsubscribe.push(
    api.canvas.onUpdate((update) => {
      // Kann noch zur vorigen Canvas gehören oder zur anderen Hälfte.
      if (update.slot !== props.half || update.path !== props.path) return
      canvas.receive(update.state)
    }),
    api.canvas.onFiles((update) => {
      if (update.slot !== props.half) return
      files.value = { ...files.value, ...update.files }
    })
  )
  api.canvas.show({ slot: props.half, path: props.path })
  sendWatched()
})
onBeforeUnmount(() => {
  for (const off of unsubscribe) off()
  // Vor der nächsten Canvas, sonst beendete diese deren Beobachtung.
  api.canvas.show({ slot: props.half })
  renderer.close()
  void canvas.flush().finally(() => canvas.dispose())
  for (const { url } of imageSources.values()) URL.revokeObjectURL(url)
  imageSources.clear()
})
</script>

<template>
  <div class="canvas-view" role="group" :aria-label="t.files.canvas.label" :data-active="active">
    <LoadingNotice v-if="canvas.mode.value === 'loading'" class="notice" :label="t.files.canvas.loading" />
    <template v-else-if="usable && canvas.doc.value">
      <CanvasMarkers :uid="uid" :colors="markerColors" />
      <VueFlow
        :id="uid"
        :nodes="flow.nodes"
        :edges="flow.edges"
        :node-types="nodeTypes as never"
        :edge-types="edgeTypes as never"
        :nodes-draggable="false"
        :nodes-connectable="false"
        :elements-selectable="false"
        :zoom-on-double-click="false"
        :elevate-nodes-on-select="false"
        :min-zoom="0.05"
        :max-zoom="4"
        @pane-ready="firstFit.paneReady(flow.nodes.length)"
        @nodes-initialized="firstFit.nodesInitialized() && fitView()"
      >
        <Background :gap="24" />
      </VueFlow>
    </template>
  </div>
</template>

<style scoped>
.canvas-view {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background: var(--base);
}

.notice {
  margin: 0;
  padding: 16px;
  color: var(--muted);
}

/* Ein Attribut nimmt keine Variable, eine Regel schon. */
.canvas-view :deep(.vue-flow__background circle) {
  fill: var(--line);
}

.canvas-view :deep(.vue-flow) {
  width: 100%;
  height: 100%;
}
</style>
