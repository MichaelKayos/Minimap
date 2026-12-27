<script setup lang="ts">
/**
 * Der Inhalt eines Dateiknotens: Kopfzeile mit dem Namen, darunter Bild, Markdown oder Text der
 * Datei, sonst eine Karte mit dem Grund; bei einer verschobenen Datei nennt und öffnet sie den neuen Ort,
 * der Knoten behält den alten (whiteboard-canvas/04). Die Wurzel ist `.body` des Knotens.
 */
import { computed, nextTick, ref, watch } from 'vue'
import type { CanvasNode } from '../../../../shared/canvas/model'
import { useCanvasContext } from '../../composables/use-canvas-context'
import { cardReason as fileCardReason, fileDisplayName, headingTarget, isMarkdownPath } from '../../canvas/node-view'
import { fileState } from '../../canvas/source-state'
import { useMessages } from '../../composables/use-i18n'
import MarkdownView from '../preview/MarkdownView.vue'

const props = defineProps<{ node: CanvasNode }>()

const context = useCanvasContext()
const t = useMessages()

const filePath = computed(() => (props.node.type === 'file' ? props.node.file : undefined))
const fileName = computed(() => fileDisplayName(filePath.value))
const resolvedPath = computed(() => (filePath.value ? context.resolved(filePath.value) : undefined))
const preview = computed(() => (filePath.value ? context.file(filePath.value) : undefined))
const isMarkdownFile = computed(() => isMarkdownPath(filePath.value))
const fileHtml = computed(() => (filePath.value ? context.html(`f:${filePath.value}`) : undefined))
const imageUrl = computed(() => (filePath.value ? context.image(filePath.value) : undefined))
const imageBroken = ref(false)
watch(imageUrl, () => (imageBroken.value = false))

/** Wo die Datei jetzt liegt, wenn sie eindeutig verschoben ist. */
const movedTo = computed(() => {
  if (!resolvedPath.value) return undefined
  const state = fileState(resolvedPath.value, preview.value, context.projectFiles())
  return state.kind === 'moved' ? state.value : undefined
})

/** Öffnet die Datei, sobald ihr Ziel bekannt ist. */
function openFile(): void {
  const target = movedTo.value ?? resolvedPath.value
  if (target) context.openFile(target)
}

/** Warum es keinen Inhalt gibt, sonst `undefined`; dann steht eine Karte da. */
const cardReason = computed(() =>
  fileCardReason(
    preview.value,
    { markdown: isMarkdownFile.value, imageBroken: imageBroken.value },
    { preview: t.value.files.preview, canvas: t.value.canvas }
  )
)

const scroller = ref<HTMLElement>()
/** `#Überschrift` im Knoten: scrollt dorthin. `#^block` und alles andere zeigt die ganze Datei. */
async function scrollToHeading(): Promise<void> {
  const target = headingTarget(props.node.subpath)
  if (!target || !fileHtml.value) return
  await nextTick()
  const heading = [...(scroller.value?.querySelectorAll('h1, h2, h3, h4, h5, h6') ?? [])].find(
    (h) => h.textContent?.trim().toLowerCase() === target
  )
  if (heading && scroller.value) scroller.value.scrollTop = (heading as HTMLElement).offsetTop
}
watch([fileHtml, () => props.node.subpath], () => void scrollToHeading(), { immediate: true, flush: 'post' })
</script>

<template>
  <div class="body file">
    <header class="file-head">
      <button type="button" class="file-name truncate" :title="t.canvas.openFile(fileName)" @click="openFile">
        {{ fileName }}
      </button>
    </header>
    <button v-if="cardReason" type="button" class="card" :title="t.canvas.openFile(fileName)" @click="openFile">
      <strong>{{ fileName }}</strong>
      <template v-if="movedTo">
        <span>{{ t.canvasSources.state.moved }}</span>
        <span>{{ movedTo }}</span>
      </template>
      <span v-else>{{ cardReason }}</span>
    </button>
    <p v-else-if="!preview" class="plain muted">{{ t.canvas.fileLoading }}</p>
    <div v-else ref="scroller" class="file-body nowheel">
      <img
        v-if="preview.kind === 'image'"
        :src="imageUrl"
        :alt="fileName"
        draggable="false"
        @error="imageBroken = true"
      />
      <MarkdownView
        v-else-if="fileHtml !== undefined"
        :html="fileHtml"
        :context="{ profile: 'canvas', path: resolvedPath }"
      />
      <pre v-else-if="preview.kind === 'text'" class="plain">{{ preview.text }}</pre>
    </div>
  </div>
</template>

<style scoped>
.plain {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.plain.muted {
  color: var(--muted);
}

.file-body :deep(> :first-child) {
  margin-top: 0;
}

.file-body :deep(> :last-child) {
  margin-bottom: 0;
}

.file-head {
  flex-shrink: 0;
  padding: 6px 12px;
  border-bottom: 1px solid color-mix(in srgb, var(--node-line) 55%, transparent);
}

.file-name {
  max-width: 100%;
  padding: 0;
  color: var(--muted);
  font: inherit;
  font-size: var(--text-s);
  background: none;
  border: 0;
  cursor: pointer;
}

.file-name:hover {
  color: var(--accent);
}

.file-body {
  position: relative;
  flex: 1;
  min-height: 0;
  padding: 8px 12px;
  overflow: auto;
}

.file-body img {
  display: block;
  max-width: 100%;
  margin: 0 auto;
}

.card {
  flex: 1;
}

.card span {
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.card:hover strong {
  color: var(--accent);
}
</style>
