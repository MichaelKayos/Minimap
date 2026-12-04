<script setup lang="ts">
import { appShortcut as shortcut } from '../app/shortcut'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import {
  PREVIEW_IMAGE_BYTES,
  PREVIEW_TEXT_BYTES,
  type FilePreview
} from '../../../shared/explorer'
import { currentLanguage, useMessages } from '../i18n'
import { fileMention, visibleName } from '../mention'
import type { CanvasMode } from '../canvas/document'
import { languageOf } from '../preview/language'
import { lineCount, lineDigits } from '../preview/line-count'
import type { RenderJob } from '../preview/render-job'
import { createRenderer } from '../preview/renderer'
import { useTerminalsStore } from '../stores/terminals'
import AppIcon from './AppIcon.vue'
import FileGlyph from './FileGlyph.vue'
import CanvasView from './canvas/CanvasView.vue'
import MarkdownView from './MarkdownView.vue'
import LoadingNotice from './LoadingNotice.vue'
import SplitSessionButton from './SplitSessionButton.vue'
import { api } from '../app/api'

/**
 * Eine Datei der Umgebung, nur zum Lesen. Für jede Datei entsteht die Ansicht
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

const text = computed(() => (preview.value?.kind === 'text' ? preview.value.text : undefined))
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

/** Die Zeilennummern als ein Text, eine je Zeile. */
const numbers = computed(() => {
  if (text.value === undefined) return ''
  const count = lineCount(text.value)
  return Array.from({ length: count }, (_, index) => index + 1).join('\n')
})
/** So breit wie die längste Nummer, gleich ob die Farben schon da sind. */
const digits = computed(() => lineDigits(text.value ?? ''))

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
const truncated = computed(() => preview.value?.kind === 'text' && preview.value.truncated)

async function openFile(): Promise<void> {
  openFailure.value = ''
  const failure = await api.preview.openFile(props.path).catch(String)
  if (failure) openFailure.value = failure
}

/** Die Canvas-Ansicht; sie schreibt vor dem Verlassen noch und fragt, wenn das nicht gelingt. */
const canvasView = ref<InstanceType<typeof CanvasView>>()

/** Zurück zur Übersicht oder, in der geteilten Ansicht, diese Hälfte schließen. */
async function leave(how: 'back' | 'close' = props.split ? 'close' : 'back'): Promise<void> {
  if (canvasView.value && !(await canvasView.value.confirmLeave())) return
  if (how === 'close') emit('close')
  else emit('back')
}

function onKeydown(event: KeyboardEvent): void {
  // Liegt ein Dialog über dieser Ansicht, gehört Esc ihm.
  if (event.key !== 'Escape' || event.defaultPrevented || !props.active) return
  // In der geteilten Ansicht schließt Esc nur diese Hälfte.
  if (terminals.dialogOpen || terminals.pickerOpen) return
  void leave()
}

let unsubscribe: (() => void) | undefined
onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  unsubscribe = api.preview.onUpdate((update) => {
    // Kann noch zur vorigen Datei gehören oder zur anderen Hälfte.
    if (update.slot !== props.half || update.path !== props.path) return
    preview.value = update.preview
    openFailure.value = ''
  })
  api.preview.show({ slot: props.half, path: props.path })
})
// Vor der nächsten Vorschau, sonst beendete diese deren Beobachtung.
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  unsubscribe?.()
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
        <h1 class="name" :title="label"><FileGlyph :name="name" /><bdi>{{ label }}</bdi></h1>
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
    <p v-if="canvasBanner" class="banner">{{ canvasBanner }}</p>
    <div class="body" :class="{ 'has-canvas': showCanvas }" tabindex="0" :aria-label="t.files.preview.content">
      <!-- Bleibt auch hinter dem Quelltext stehen, damit eine wieder gültige Datei sich zeigt. -->
      <CanvasView
        v-if="isCanvas && !showSource"
        v-show="showCanvas"
        ref="canvasView"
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
        <div v-else-if="preview.kind === 'image'" class="image">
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
          <!-- Das HTML ist maskiert, siehe `preview/highlight.ts`. -->
          <div v-if="html !== undefined" class="code" v-html="html"></div>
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
.code :deep(pre) {
  min-height: 100%;
  box-sizing: border-box;
  margin: 0;
  padding: 12px 16px;
  background: var(--base) !important;
  tab-size: 4;
}

.markdown {
  max-width: 116ch;
  padding: 16px clamp(16px, 4vw, 40px) 24px;
}

.markdown :deep(> :not(table, pre, .diagram)) {
  max-width: 75ch;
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
