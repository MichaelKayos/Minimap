<script setup lang="ts">
/**
 * Ein Knoten der Canvas, je nach Art: Text, Datei, Link oder Gruppe. Text kommt
 * nur als HTML aus dem Arbeits-Thread (`MarkdownView`) oder als reiner Text.
 */
import { Handle, Position } from '@vue-flow/core'
import { NodeResizer } from '@vue-flow/node-resizer'
import '@vue-flow/node-resizer/dist/style.css'
import { computed, nextTick, ref, watch } from 'vue'
import { PREVIEW_IMAGE_BYTES } from '../../../../shared/explorer'
import type { Side } from '../../../../shared/canvas/model'
import { presetColor } from '../../canvas/colors'
import { useCanvasContext } from '../../canvas/context'
import type { CanvasNodeData } from '../../canvas/flow'
import { nodeStyle } from '../../canvas/style'
import { useMessages } from '../../i18n'
import { visibleName } from '../../mention'
import MarkdownView from '../MarkdownView.vue'
import CanvasShape from './CanvasShape.vue'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ data: CanvasNodeData; selected?: boolean; dimensions?: { width: number; height: number } }>()

const context = useCanvasContext()
const t = useMessages()

const node = computed(() => props.data.node)
const look = computed(() => nodeStyle(node.value))
const tone = computed(() => presetColor(node.value.color, context.theme))
const isGroup = computed(() => node.value.type === 'group')
const dynamic = computed(() => !!node.value.dynamicHeight && !isGroup.value)

const rootStyle = computed(() => {
  const line = tone.value ?? 'var(--line-strong)'
  const fill = isGroup.value
    ? tone.value
      ? `color-mix(in srgb, ${tone.value} 9%, transparent)`
      : 'color-mix(in srgb, var(--text) 3%, transparent)'
    : tone.value
      ? `color-mix(in srgb, ${tone.value} 14%, var(--surface))`
      : 'var(--surface)'
  return { '--node-line': line, '--node-fill': fill }
})

const SIDES: Record<Side, Position> = {
  top: Position.Top,
  right: Position.Right,
  bottom: Position.Bottom,
  left: Position.Left
}
const sides = Object.keys(SIDES) as Side[]

const canEdit = computed(() => context.editable())

// --- Text ---
const textHtml = computed(() => context.html(`n:${node.value.id}`))
const editing = computed(() => context.edit.editing.value === node.value.id)
/**
 * Vue Flow zeigt einen Knoten erst, wenn er vermessen ist (`visibility: hidden` bis dahin), und Verstecktes
 * nimmt keinen Fokus. Ein eben angelegter Knoten bekommt das Textfeld darum erst danach in die Hand.
 */
const measured = computed(() => !!props.dimensions?.width && !!props.dimensions.height)
const field = ref<HTMLTextAreaElement>()
watch(
  () => editing.value && measured.value,
  async (open) => {
    if (!open) return
    await nextTick()
    field.value?.focus()
    field.value?.setSelectionRange(field.value.value.length, field.value.value.length)
  },
  { immediate: true, flush: 'post' }
)

// --- Datei ---
const filePath = computed(() => (node.value.type === 'file' ? node.value.file : undefined))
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
  const subpath = node.value.subpath
  if (!subpath || !fileHtml.value) return
  const target = subpath.slice(subpath.lastIndexOf('#') + 1).trim().toLowerCase()
  if (!target || target.startsWith('^')) return
  await nextTick()
  const heading = [...(scroller.value?.querySelectorAll('h1, h2, h3, h4, h5, h6') ?? [])].find(
    (h) => h.textContent?.trim().toLowerCase() === target
  )
  if (heading && scroller.value) scroller.value.scrollTop = (heading as HTMLElement).offsetTop
}
watch([fileHtml, () => node.value.subpath], () => void scrollToHeading(), { immediate: true, flush: 'post' })

// --- Link ---
const host = computed(() => {
  try {
    return new URL(node.value.url ?? '').host
  } catch {
    return ''
  }
})
function openLink(): void {
  // Der Hauptprozess prüft die Adresse und gibt sie an den Browser.
  if (node.value.url) window.open(node.value.url)
}

// --- Gruppe ---
const background = computed(() => (isGroup.value && node.value.background ? context.image(node.value.background) : undefined))
const backgroundStyle = computed(() => {
  const how = node.value.backgroundStyle
  const base = { backgroundImage: `url("${background.value}")`, backgroundPosition: 'center' }
  if (how === 'repeat') return { ...base, backgroundRepeat: 'repeat' }
  return { ...base, backgroundRepeat: 'no-repeat', backgroundSize: how === 'ratio' ? 'contain' : 'cover' }
})
</script>

<template>
  <div
    class="canvas-node"
    :class="[`type-${node.type}`, `shape-${look.shape}`, `border-${look.border}`, `align-${look.align}`, { dynamic, selected, editable: canEdit }]"
    :style="rootStyle"
  >
    <NodeResizer
      v-if="canEdit"
      :is-visible="selected"
      :min-width="60"
      :min-height="40"
      :keep-aspect-ratio="!!node.ratio"
      @resize-start="context.resizeStart(node.id)"
      @resize-end="context.resizeEnd(node.id, $event.params)"
    />
    <template v-if="isGroup">
      <div v-if="background" class="group-background" :style="backgroundStyle"></div>
      <div v-if="node.label" class="group-label" :title="node.label">{{ node.label }}</div>
    </template>
    <template v-else>
      <CanvasShape :shape="look.shape" :width="node.width" :height="node.height" />
      <div v-if="node.type === 'text'" class="body text">
        <textarea
          v-if="editing"
          ref="field"
          v-model="context.edit.draft.value"
          class="text-field nodrag nopan nowheel"
          :class="{ halted: !canEdit }"
          :readonly="!canEdit"
          :aria-label="t.files.canvas.edit.textField"
          spellcheck="false"
          @input="context.edit.typed()"
          @blur="context.edit.end()"
          @keydown.esc.prevent="context.edit.end()"
        ></textarea>
        <MarkdownView v-else-if="textHtml !== undefined" :html="textHtml" />
        <p v-else class="plain">{{ node.text }}</p>
      </div>
      <div v-else-if="node.type === 'file'" class="body file">
        <header class="file-head">
          <button type="button" class="file-name" :title="t.files.canvas.openFile(fileName)" @click="resolvedPath && context.openFile(resolvedPath)">
            {{ fileName }}
          </button>
        </header>
        <button
          v-if="cardReason"
          type="button"
          class="card"
          :title="t.files.canvas.openFile(fileName)"
          @click="resolvedPath && context.openFile(resolvedPath)"
        >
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
      <button v-else type="button" class="body link-card" :title="t.files.canvas.openLink(host)" @click="openLink">
        <strong v-if="host">{{ host }}</strong>
        <span class="url">{{ node.url }}</span>
      </button>
    </template>
    <!-- Anschlüsse für die Kanten: 1 px, damit die Enden auf dem Rand liegen. Der Punkt zum Greifen ist nur beim Darüberfahren oder Wählen zu sehen. -->
    <template v-for="side in sides" :key="side">
      <Handle
        :id="side"
        type="source"
        :position="SIDES[side]"
        :connectable="canEdit"
        :connectable-start="canEdit"
        :connectable-end="false"
        class="anchor source"
      />
      <Handle
        :id="side"
        type="target"
        :position="SIDES[side]"
        :connectable="canEdit"
        :connectable-start="false"
        :connectable-end="canEdit"
        class="anchor target"
      />
    </template>
  </div>
</template>

<style scoped>
.canvas-node {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  color: var(--text);
  font-size: var(--text-base);
  text-align: left;
}

.canvas-node.dynamic {
  height: auto;
}

.align-center {
  text-align: center;
}

.align-right {
  text-align: right;
}

.body {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 10px 14px;
  overflow: hidden;
}

.dynamic .body {
  height: auto;
}

/* Der Inhalt bleibt innerhalb der Form. */
.shape-diamond .body {
  padding: 22% 24%;
}

.shape-circle .body {
  padding: 13% 15%;
}

.shape-pill .body {
  padding-inline: 8%;
}

.shape-parallelogram .body {
  padding-inline: 12%;
}

.shape-predefined-process .body {
  padding-inline: 14%;
}

.shape-database .body {
  padding-top: 20px;
}

.plain {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.plain.muted {
  color: var(--muted);
}

.body :deep(> :first-child),
.file-body :deep(> :first-child) {
  margin-top: 0;
}

.body :deep(> :last-child),
.file-body :deep(> :last-child) {
  margin-bottom: 0;
}

.file {
  display: flex;
  flex-direction: column;
  padding: 0;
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

.card,
.link-card {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  width: 100%;
  min-height: 0;
  padding: 10px 14px;
  overflow: hidden;
  color: inherit;
  font: inherit;
  text-align: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}

.card {
  flex: 1;
}

.card span,
.link-card .url {
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.link-card:hover strong,
.card:hover strong {
  color: var(--accent);
}

/* Gruppe: Rahmen mit Beschriftung, der Inhalt liegt als eigene Knoten darüber. */
.type-group {
  background: var(--node-fill);
  border: 2px solid var(--node-line);
  border-radius: var(--radius-l);
}

.type-group.border-dashed {
  border-style: dashed;
}

.type-group.border-dotted {
  border-style: dotted;
}

.type-group.border-invisible {
  border-color: transparent;
}

.group-background {
  position: absolute;
  inset: 0;
  border-radius: calc(var(--radius-l) - 2px);
  opacity: 0.55;
}

.group-label {
  position: relative;
  max-width: 100%;
  padding: 8px 14px;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Die Anschlüsse sind 1 px groß und messen die Enden der Kanten; der Punkt zum Greifen hängt daran. */
.anchor {
  width: 1px;
  min-width: 0;
  height: 1px;
  min-height: 0;
  background: transparent;
  border: 0;
  pointer-events: none;
}

.canvas-node .anchor.target {
  pointer-events: none;
}

.canvas-node.editable .anchor.source {
  pointer-events: all;
  cursor: crosshair;
}

.anchor::before {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 12px;
  height: 12px;
  box-sizing: border-box;
  margin: -6px 0 0 -6px;
  background: var(--accent);
  border: 2px solid var(--base);
  border-radius: 50%;
  opacity: 0;
  content: '';
}

.canvas-node.editable:hover .anchor.source::before,
.canvas-node.editable.selected .anchor.source::before {
  opacity: 1;
}

.canvas-node.selected:not(.type-group) {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
  border-radius: var(--radius-m);
}

.canvas-node.selected.type-group {
  border-color: var(--accent);
}

.text-field.halted {
  color: var(--muted);
  cursor: not-allowed;
}

.text-field {
  display: block;
  width: 100%;
  height: 100%;
  min-height: 2.4em;
  box-sizing: border-box;
  padding: 0;
  color: inherit;
  font: inherit;
  text-align: inherit;
  background: transparent;
  border: 0;
  outline: 0;
  resize: none;
}

</style>
