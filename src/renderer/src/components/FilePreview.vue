<script setup lang="ts">
import { appShortcut as shortcut } from '../app/shortcut'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import {
  PREVIEW_IMAGE_BYTES,
  PREVIEW_TEXT_BYTES,
  type FilePreview
} from '../../../shared/explorer'
import { currentLanguage, useMessages } from '../i18n'
import { fileMention, visibleName } from '../mention'
import type { CanvasMode } from '../canvas/document'
import { createAutoSaver } from '../preview/auto-saver'
import { createEditModel, type Notice } from '../preview/edit-model'
import { languageOf } from '../preview/language'
import { editorLines, lineCount, lineDigits, longestLine } from '../preview/line-count'
import type { RenderJob } from '../preview/render-job'
import { createRenderer } from '../preview/renderer'
import { useEditingStore, type EditGuard } from '../stores/editing'
import { useTerminalsStore } from '../stores/terminals'
import AppIcon from './AppIcon.vue'
import FileGlyph from './FileGlyph.vue'
import CanvasView from './canvas/CanvasView.vue'
import MarkdownView from './MarkdownView.vue'
import LoadingNotice from './LoadingNotice.vue'
import SplitSessionButton from './SplitSessionButton.vue'
import { api } from '../app/api'

/**
 * Eine Datei der Umgebung. Text, den die Vorschau ganz lesen kann, ist selbst der
 * Editor; alles andere ist nur zum Lesen. Für jede Datei entsteht die Ansicht
 * neu. Der Inhalt ist nicht vertrauenswürdig.
 */
const props = withDefaults(
  defineProps<{
    path: string
    /** In welcher Hälfte des Hauptbereichs die Datei steht. */
    half?: 'primary' | 'secondary'
    /** Der Hauptbereich ist geteilt: Die Kopfzeile bekommt ein ✕. */
    split?: boolean
    /** Nur die aktive Hälfte reagiert auf die Tastatur. */
    active?: boolean
    /** Raster ist bereits in der gemeinsamen Kopfzeile erreichbar. */
    sharedToolbar?: boolean
  }>(),
  { half: 'primary', split: false, active: true }
)
const emit = defineEmits<{ back: []; close: [] }>()

const terminals = useTerminalsStore()
const t = useMessages()
const edits = useEditingStore()
const name = props.path.slice(props.path.lastIndexOf('/') + 1)
const label = visibleName(name)
const pathLabel = visibleName(props.path)
const language = languageOf(name)
const isMarkdown = language === 'markdown'
const isCanvas = name.toLowerCase().endsWith('.canvas')

const preview = shallowRef<FilePreview>()
/** Bei Markdown: der Quelltext statt der Darstellung. */
const showSource = ref(false)
/** Warum sich die Datei nicht im Standardprogramm öffnen ließ. */
const openFailure = ref('')

/** Der Text im Editor und was beim Speichern und bei Änderungen von außen gilt. */
const model = createEditModel({
  path: props.path,
  save: (path, text, expectedHash, overwrite) =>
    api.preview.save({ path, text, expectedHash, overwrite }).catch((error: unknown) => ({
      ok: false as const,
      reason: 'failed' as const,
      message: error instanceof Error ? error.message : String(error)
    })),
  confirmOverwrite: () => edits.askOverwrite(label),
  show(shown) {
    preview.value = shown
    openFailure.value = ''
  }
})
// Eine Canvas schreibt nur die Canvas-Ansicht, nie der Texteditor: sonst schrieben zwei in dieselbe Datei.
const editable = computed(() => !isCanvas && model.editing.value)
const dirty = model.dirty
const area = useTemplateRef<HTMLTextAreaElement>('area')

const autoSaver = createAutoSaver({
  enabled: () => edits.autoSave,
  // Steht eine Entscheidung zur Änderung von außen aus, wartet das Speichern.
  ready: () => model.dirty.value && !model.notice.value,
  save: () => model.save({ silent: true })
})

/** Cmd+S, und beim Verlassen. Gespeichert wird sofort. */
function saveNow(): Promise<boolean> {
  autoSaver.cancel()
  return model.save()
}

const guard: EditGuard = {
  path: props.path,
  name: label,
  isDirty: () => model.dirty.value,
  canAutoSave: () => !model.notice.value,
  save: saveNow,
  autoSave: () => {
    autoSaver.cancel()
    return model.save({ silent: true })
  },
  snapshot: () =>
    model.base.value ? { draft: model.draft.value, base: model.base.value } : undefined
}

const text = computed(() => {
  if (editable.value) return model.draft.value
  return preview.value?.kind === 'text' ? preview.value.text : undefined
})
const asMarkdown = computed(() => isMarkdown && !showSource.value)

/** Wie die Canvas-Ansicht ihre Datei sieht; ohne brauchbaren Stand zeigt die Vorschau den Quelltext. */
const canvasMode = ref<CanvasMode>('loading')
const canvasUsable = computed(
  () => canvasMode.value === 'loading' || canvasMode.value === 'edit' || canvasMode.value === 'readOnly'
)
/** Die Canvas steht an Stelle von Text und Bild. */
const showCanvas = computed(() => isCanvas && !showSource.value && canvasUsable.value)
const canvasBanner = computed(() => {
  if (!isCanvas || showSource.value) return undefined
  const texts = t.value.files.canvas
  if (canvasMode.value === 'invalidAtStart') return texts.invalidAtStart
  return canvasMode.value === 'tooLarge' ? texts.tooLarge : undefined
})

const noticeText = computed(() => {
  const texts: Record<Notice, string> = t.value.files.editing.notice
  return model.notice.value ? texts[model.notice.value] : ''
})

function onInput(event: Event): void {
  model.draft.value = (event.target as HTMLTextAreaElement).value
  autoSaver.touch()
}

function reloadFromDisk(): void {
  autoSaver.cancel()
  model.reload()
}

function keepMine(): void {
  model.keep()
  // Die Wahl ist getroffen: Das automatische Speichern darf wieder.
  if (model.dirty.value) autoSaver.touch()
}

// Wird es eingeschaltet, während es Änderungen gibt, speichert es auch diese.
watch(
  () => edits.autoSave,
  (on) => {
    if (on && model.dirty.value) autoSaver.touch()
    else autoSaver.cancel()
  }
)

/** Der Hauptprozess meldet jeden neuen Stand der Datei. */
function received(update: FilePreview): void {
  const field = area.value
  const caret =
    field && document.activeElement === field
      ? { start: field.selectionStart, end: field.selectionEnd }
      : undefined
  model.accept(update)
  // Auch wenn der Editor den Stand nicht übernimmt: Bis hier war nichts zu sehen.
  if (!preview.value) preview.value = update
  openFailure.value = ''
  // Lädt der Editor nach, rückt die Schreibmarke so wenig wie möglich.
  if (caret) {
    void nextTick(() => {
      const length = area.value?.value.length ?? 0
      area.value?.setSelectionRange(Math.min(caret.start, length), Math.min(caret.end, length))
    })
  }
}

/** Die Zeilennummern als ein Text, eine je Zeile. */
const numbers = computed(() => {
  if (text.value === undefined) return ''
  const count = lineCount(text.value)
  return Array.from({ length: count }, (_, index) => index + 1).join('\n')
})
/** So breit wie die längste Nummer, gleich ob die Farben schon da sind. */
const digits = computed(() => lineDigits(text.value ?? ''))
/** Der Editor liegt über der Darstellung und ist so groß wie sie. */
const editorSize = computed(() => ({
  '--lines': editorLines(text.value ?? ''),
  '--cols': longestLine(text.value ?? '')
}))

/** `undefined`: Es gibt nichts einzufärben oder darzustellen. */
const job = computed<RenderJob | undefined>(() => {
  if (text.value === undefined) return undefined
  if (asMarkdown.value) return { kind: 'markdown', text: text.value, uiLanguage: currentLanguage() }
  return language ? { kind: 'code', text: text.value, language } : undefined
})

/**
 * Das letzte Ergebnis. Ändert sich die Datei, bleibt es stehen, bis das neue da
 * ist. So springt die Ansicht nicht.
 */
const rendered = shallowRef<{ kind: RenderJob['kind']; html?: string }>()
const html = computed(() =>
  rendered.value && rendered.value.kind === job.value?.kind ? rendered.value.html : undefined
)
/** Die Darstellung steht noch aus. Beim Code ist so lange der reine Text zu sehen. */
const pending = computed(() => !!job.value && rendered.value?.kind !== job.value.kind)

const renderer = createRenderer(({ kind }, result) => {
  if (text.value !== undefined) rendered.value = { kind, ...result }
})
watch(
  // Auch die Sprache: Die Darstellung fügt eigenen Text ein (Eigenschaften, Bild).
  () => [text.value, asMarkdown.value, currentLanguage()],
  () => {
    // Ist die Datei weg oder kein Text mehr, gilt auch das Dargestellte nicht mehr.
    if (text.value === undefined) rendered.value = undefined
    if (job.value) renderer.render(job.value)
  }
)

/** Das Bild als Adresse für `<img>`. Darin läuft auch in einem SVG kein Skript. */
const imageUrl = ref<string>()
const imageBroken = ref(false)
function dropImage(): void {
  if (imageUrl.value) URL.revokeObjectURL(imageUrl.value)
  imageUrl.value = undefined
  imageBroken.value = false
}
watch(preview, (current) => {
  dropImage()
  if (current?.kind !== 'image') return
  const blob = new Blob([current.data as Uint8Array<ArrayBuffer>], {
    type: current.mimeType
  })
  imageUrl.value = URL.createObjectURL(blob)
})

const megabytes = (bytes: number): string => `${bytes / (1024 * 1024)} MB`

/** „Keine Vorschau“ und warum, falls es etwas zu sagen gibt. */
const nothing = computed<{ reason?: string } | undefined>(() => {
  // Ungespeicherte Änderungen bleiben im Editor, was die Datei auch wird.
  if (editable.value) return undefined
  const current = preview.value
  const texts = t.value.files.preview
  if (current?.kind === 'none') {
    return {
      reason: current.tooLarge ? texts.imageTooLarge(megabytes(PREVIEW_IMAGE_BYTES)) : ''
    }
  }
  if (current?.kind === 'unavailable') {
    return {
      reason: {
        missing: texts.missing,
        outside: texts.outside,
        unreadable: texts.unreadable
      }[current.reason]
    }
  }
  return imageBroken.value ? { reason: texts.imageBroken } : undefined
})
const canOpen = computed(() => preview.value?.kind !== 'unavailable')
const isImage = computed(() => !editable.value && preview.value?.kind === 'image')
const truncated = computed(() => preview.value?.kind === 'text' && preview.value.truncated)

async function openFile(): Promise<void> {
  openFailure.value = ''
  const failure = await api.preview.openFile(props.path).catch(String)
  if (failure) openFailure.value = failure
}

/** Zurück zur Übersicht oder, in der geteilten Ansicht, diese Hälfte schließen. Eine Canvas mit ungeschriebenen Änderungen fragt im Store (`registerLeaveGuard`). */
function leave(how: 'back' | 'close' = props.split ? 'close' : 'back'): void {
  if (how === 'close') emit('close')
  else emit('back')
}

function onKeydown(event: KeyboardEvent): void {
  // Liegt ein Dialog über dieser Ansicht, gehört Esc ihm.
  if (event.key !== 'Escape' || event.defaultPrevented || !props.active) return
  // In der geteilten Ansicht schließt Esc nur diese Hälfte.
  if (terminals.dialogOpen || terminals.pickerOpen) return
  if (document.querySelector('dialog:modal')) return
  // Sonst schlösse dieses Esc eine Rückfrage, die dabei erst aufgeht.
  event.preventDefault()
  leave()
}

// Zog die Datei in die andere Hälfte um, gelten ihre Änderungen weiter.
const held = edits.take(props.path)
if (held) model.restore(held)

let unsubscribe: (() => void) | undefined
let unsubscribeSave: (() => void) | undefined
onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  edits.register(props.half, guard)
  unsubscribe = api.preview.onUpdate((update) => {
    // Kann noch zur vorigen Datei gehören oder zur anderen Hälfte.
    if (update.slot !== props.half || update.path !== props.path) return
    received(update.preview)
  })
  // Nur die aktive Hälfte reagiert auf Cmd+S.
  unsubscribeSave = api.preview.onSaveRequested(() => {
    if (props.active && editable.value) void saveNow()
  })
  api.preview.show({ slot: props.half, path: props.path })
})
// Vor der nächsten Vorschau, sonst beendete diese deren Beobachtung.
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  unsubscribe?.()
  unsubscribeSave?.()
  autoSaver.cancel()
  edits.unregister(props.half, guard)
  api.preview.show({ slot: props.half })
  renderer.close()
  dropImage()
})
</script>

<template>
  <div class="file-preview">
    <header class="bar">
      <button v-if="!sharedToolbar" type="button" class="button back" :title="shortcut.titled(t.files.preview.backTitle, 'backToGrid')" @click="leave('back')">
        {{ t.files.preview.back }}
      </button>
      <div class="file-label">
        <h1 class="name" :title="label">
          <FileGlyph :name="name" /><bdi>{{ label }}</bdi
          ><span
            v-if="dirty"
            class="dirty"
            role="img"
            :aria-label="t.files.editing.unsavedMark"
            :title="t.files.editing.unsavedMark"
            >*</span
          >
        </h1>
        <bdi class="path" :title="pathLabel">{{ pathLabel }}</bdi>
      </div>
      <div class="preview-actions">
        <div v-if="(isMarkdown && text !== undefined) || (isCanvas && canvasUsable)" class="modes" role="group" :aria-label="t.files.preview.view">
          <button type="button" class="button" :aria-pressed="!showSource" @click="showSource = false">
            {{ t.files.preview.rendered }}
          </button>
          <button type="button" class="button" :aria-pressed="showSource" @click="showSource = true">
            {{ t.files.preview.source }}
          </button>
        </div>
        <SplitSessionButton />
        <button
          type="button"
          class="button more"
          :title="t.files.preview.more"
          :aria-label="t.files.preview.more"
          aria-haspopup="menu"
          @click="terminals.showEntryMenu(path, fileMention(path), false)"
        >
          <AppIcon name="more" />
        </button>
        <button
          v-if="split"
          type="button"
          class="button close"
          :title="t.files.preview.closeHalf"
          :aria-label="t.files.preview.closeHalf"
          @click="leave('close')"
        >
          <AppIcon name="close" />
        </button>
      </div>
    </header>
    <p v-if="truncated" class="banner">
      {{ t.files.preview.truncated(megabytes(PREVIEW_TEXT_BYTES)) }}
      <button type="button" class="button" @click="openFile">{{ t.files.preview.openExternally }}</button>
    </p>
    <p v-if="openFailure" class="banner" role="alert">{{ t.files.preview.openFailed(openFailure) }}</p>
    <p v-if="model.notice.value" class="banner" role="alert">
      {{ noticeText }}
      <button type="button" class="button" @click="reloadFromDisk">{{ t.files.editing.reload }}</button>
      <button type="button" class="button" @click="keepMine">{{ t.files.editing.keepMine }}</button>
    </p>
    <p v-if="model.failure.value" class="banner failure" role="alert">
      {{ t.files.editing.saveFailed(model.failure.value) }}
    </p>
    <p v-if="canvasBanner" class="banner">{{ canvasBanner }}</p>
    <div class="body" :class="{ 'has-canvas': showCanvas }" tabindex="0" :aria-label="t.files.preview.content">
      <!-- Bleibt auch hinter dem Quelltext stehen, damit eine wieder gültige Datei sich zeigt. -->
      <CanvasView
        v-if="isCanvas"
        v-show="showCanvas"
        :path="path"
        :half="half"
        :active="active"
        @mode="canvasMode = $event"
        @close="leave()"
      />
      <template v-if="!showCanvas">
        <LoadingNotice v-if="!preview" class="notice" :label="t.files.preview.reading" />
        <div v-else-if="nothing" class="nothing">
          <h2>{{ t.files.preview.nothing }}</h2>
          <p v-if="nothing.reason" class="notice">{{ nothing.reason }}</p>
          <button v-if="canOpen" type="button" class="button" @click="openFile">
            {{ t.files.preview.openExternally }}
          </button>
        </div>
        <div v-else-if="isImage" class="image">
          <img
            v-if="imageUrl"
            :src="imageUrl"
            :alt="label"
            draggable="false"
            @error="imageBroken = true"
          />
        </div>
        <MarkdownView v-else-if="asMarkdown && html !== undefined" class="markdown" :html="html" />
        <LoadingNotice v-else-if="asMarkdown && pending" class="notice" :label="t.files.preview.rendering" />
        <div v-else class="numbered" :style="{ '--digits': digits }">
          <pre class="gutter" aria-hidden="true">{{ numbers }}</pre>
          <!--
            Der Editor ist ein durchsichtiges Textfeld über der eingefärbten
            Darstellung und deckt sie genau. Das HTML ist maskiert, siehe
            `preview/highlight.ts`.
          -->
          <div v-if="editable" class="code editor" :style="editorSize">
            <div v-if="html !== undefined" class="layer" v-html="html"></div>
            <pre v-else class="layer plain">{{ text }}</pre>
            <textarea
              ref="area"
              class="input"
              :aria-label="t.files.editing.textArea"
              spellcheck="false"
              autocomplete="off"
              autocapitalize="off"
              wrap="off"
              :value="text"
              @input="onInput"
            ></textarea>
          </div>
          <div v-else-if="html !== undefined" class="code" v-html="html"></div>
          <pre v-else class="code">{{ text }}</pre>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.file-preview {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  container-type: inline-size;
  background: var(--base);
}

.bar {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 7px 12px;
  min-height: var(--header-height, 62px);
  box-sizing: border-box;
  padding: 9px 15px;
  white-space: nowrap;
  background: var(--sidebar);
  border-bottom: 1px solid var(--line);
}

.back {
  flex-shrink: 0;
}

.file-label {
  flex: 1 1 125px;
  min-width: 0;
}

.name {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: var(--text-l);
  font-weight: 670;
}

.dirty {
  flex-shrink: 0;
  color: var(--amber);
}

.name bdi,
.path {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.path {
  display: block;
  margin-top: 3px;
  color: var(--muted);
  font-size: var(--text-s);
}

.preview-actions {
  display: flex;
  flex-wrap: wrap;
  min-width: 0;
  max-width: 100%;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  margin-left: auto;
}

.preview-actions .button {
  min-height: 29px;
  padding: 4px 7px;
  font-size: var(--text-s);
}

.modes {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.modes .button {
  min-height: 0;
  padding: 3px 6px;
  color: var(--muted);
  background: transparent;
  border-color: transparent;
}

.modes .button:hover {
  color: var(--text);
  background: var(--hover);
}

.modes .button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--selected);
}

.preview-actions .close {
  display: grid;
  place-items: center;
  width: 30px;
  padding: 0;
  color: var(--muted);
  background: transparent;
  border-color: transparent;
}

.preview-actions .close:hover {
  color: var(--text);
  background: var(--hover);
}

.banner {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  margin: 12px 15px 0;
  padding: 8px 12px;
  color: var(--amber);
  background: var(--amber-bg);
  overflow-wrap: anywhere;
  border: 1px solid var(--amber-line);
  border-radius: var(--radius-m);
}

.body {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

/* Die Canvas pannt und zoomt selbst. */
.body.has-canvas {
  overflow: hidden;
}

.notice {
  margin: 0;
  color: var(--muted);
}

.body > .notice {
  padding: 16px;
}

.nothing {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: 28px 22px;
}

.nothing h2,
.nothing p {
  margin: 0;
}

.nothing h2 {
  font-size: var(--text-l);
  font-weight: 670;
}

.nothing .button,
.banner .button {
  white-space: normal;
}

.image {
  padding: 16px;
}

/* Kariert, damit man auch dunkle Bilder ohne Hintergrund sieht. */
.image img {
  display: block;
  max-width: 100%;
  margin: 0 auto;
  background: repeating-conic-gradient(var(--checker-light) 0 25%, var(--checker-dark) 0 50%) 0 0 / 16px 16px;
}

/* Nummern und Code nebeneinander, Zeile für Zeile auf gleicher Höhe. */
.numbered {
  display: flex;
  width: max-content;
  min-width: 100%;
  min-height: 100%;
  background: var(--base);
}

.gutter,
.code,
.code :deep(pre) {
  font-family: var(--mono);
  font-size: var(--text-m);
  line-height: 22px;
}

.code :deep(code) {
  font: inherit;
}

/* Bleibt beim waagerechten Scrollen stehen und kommt nicht mit in die Zwischenablage. */
.gutter {
  position: sticky;
  left: 0;
  z-index: 1;
  flex-shrink: 0;
  width: calc(var(--digits) * 1ch + 28px);
  box-sizing: border-box;
  margin: 0;
  padding: 12px 12px 12px 16px;
  color: var(--hidden);
  text-align: right;
  background: var(--base);
  user-select: none;
}

.code {
  flex: 1;
}

pre.code,
.layer.plain,
.code :deep(pre) {
  min-height: 100%;
  box-sizing: border-box;
  margin: 0;
  padding: 12px 16px;
  background: var(--base) !important;
  tab-size: 4;
}

/* Die Darstellung gibt die Größe vor, das Textfeld liegt genau darüber. */
.editor {
  position: relative;
  min-width: calc(var(--cols) * 1ch + 32px);
  min-height: calc(var(--lines) * 22px + 24px);
}

/* Kopiert wird der Text des Textfelds, nicht zusätzlich der der Darstellung. */
.layer {
  user-select: none;
}

.input {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 12px 16px;
  overflow: hidden;
  font-family: var(--mono);
  font-size: 12.5px;
  line-height: 22px;
  color: transparent;
  white-space: pre;
  tab-size: 4;
  resize: none;
  background: transparent;
  border: 0;
  outline: none;
  caret-color: var(--text);
}

.input::selection {
  color: transparent;
  background: color-mix(in srgb, var(--accent) 35%, transparent);
}

.banner.failure {
  color: var(--red);
}

.markdown {
  padding: 16px clamp(16px, 4vw, 40px) 24px;
}

@container (max-width: 280px) {
  .bar {
    gap: 5px 8px;
    padding: 8px;
  }

  .banner {
    margin-inline: 8px;
    padding-inline: 8px;
  }

  .nothing {
    padding-inline: 8px;
    overflow-wrap: anywhere;
  }
}
</style>
