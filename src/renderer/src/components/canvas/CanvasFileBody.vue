<script setup lang="ts">
/**
 * Der Inhalt eines Dateiknotens: Kopfzeile mit dem Namen, darunter Bild, Markdown oder Text der
 * Datei, sonst eine Karte mit dem Grund. Die Wurzel ist `.body` des Knotens.
 */
import { computed, nextTick, ref, watch } from 'vue'
import { PREVIEW_IMAGE_BYTES } from '../../../../shared/explorer'
import type { CanvasNode } from '../../../../shared/canvas/model'
import { useCanvasContext } from '../../canvas/context'
import { useMessages } from '../../i18n'
import { visibleName } from '../../mention'
import MarkdownView from '../MarkdownView.vue'

const props = defineProps<{ node: CanvasNode }>()

const context = useCanvasContext()
const t = useMessages()

const filePath = computed(() => (props.node.type === 'file' ? props.node.file : undefined))
const fileName = computed(() => {
  const path = filePath.value ?? ''
  return visibleName(path.slice(path.lastIndexOf('/') + 1))
})
const resolvedPath = computed(() => (filePath.value ? context.resolved(filePath.value) : undefined))
const preview = computed(() => (filePath.value ? context.file(filePath.value) : undefined))
const isMarkdownFile = computed(() => /\.(md|markdown)$/i.test(filePath.value ?? ''))
const fileHtml = computed(() => (filePath.value ? context.html(`f:${filePath.value}`) : undefined))
const imageUrl = computed(() => (filePath.value ? context.image(filePath.value) : undefined))
const imageBroken = ref(false)
watch(imageUrl, () => (imageBroken.value = false))

/** Öffnet die Datei, sobald ihr Ziel bekannt ist. */
function openFile(): void {
  if (resolvedPath.value) context.openFile(resolvedPath.value)
}

const megabytes = `${PREVIEW_IMAGE_BYTES / (1024 * 1024)} MB`
/** Warum es keinen Inhalt gibt, sonst `undefined`; dann steht eine Karte da. */
const cardReason = computed<string | undefined>(() => {
  const current = preview.value
  const texts = t.value.files.preview
  if (!current) return undefined
  if (current.kind === 'unavailable') {
    return { missing: texts.missing, outside: texts.outside, unreadable: texts.unreadable }[current.reason]
  }
  if (current.kind === 'none') return current.tooLarge ? texts.imageTooLarge(megabytes) : t.value.files.canvas.noPreview
  if (current.kind === 'text' && !isMarkdownFile.value) return t.value.files.canvas.noPreview
  if (imageBroken.value) return t.value.files.canvas.imageBroken
  return undefined
})

const scroller = ref<HTMLElement>()
/** `#Überschrift` im Knoten: scrollt dorthin. `#^block` und alles andere zeigt die ganze Datei. */
async function scrollToHeading(): Promise<void> {
  const subpath = props.node.subpath
  if (!subpath || !fileHtml.value) return
  const target = subpath.slice(subpath.lastIndexOf('#') + 1).trim().toLowerCase()
  if (!target || target.startsWith('^')) return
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
      <button type="button" class="file-name" :title="t.files.canvas.openFile(fileName)" @click="openFile">
        {{ fileName }}
      </button>
    </header>
    <button v-if="cardReason" type="button" class="card" :title="t.files.canvas.openFile(fileName)" @click="openFile">
      <strong>{{ fileName }}</strong>
      <span>{{ cardReason }}</span>
    </button>
    <p v-else-if="!preview" class="plain muted">{{ t.files.canvas.fileLoading }}</p>
    <div v-else ref="scroller" class="file-body nowheel">
      <img v-if="preview.kind === 'image'" :src="imageUrl" :alt="fileName" draggable="false" @error="imageBroken = true" />
      <MarkdownView v-else-if="fileHtml !== undefined" :html="fileHtml" />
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
  overflow: hidden;
  color: var(--muted);
  font: inherit;
  font-size: var(--text-s);
  text-overflow: ellipsis;
  white-space: nowrap;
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
