<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import {
  PREVIEW_IMAGE_BYTES,
  PREVIEW_TEXT_BYTES,
  type FilePreview
} from '../../../shared/explorer'
import { languageOf } from '../preview/language'
import type { RenderJob } from '../preview/render-job'
import { createRenderer } from '../preview/renderer'
import { useTerminalsStore } from '../stores/terminals'
import SplitSessionButton from './SplitSessionButton.vue'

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
  }>(),
  { half: 'primary', split: false, active: true }
)
const emit = defineEmits<{ back: []; close: [] }>()

const terminals = useTerminalsStore()
const name = props.path.slice(props.path.lastIndexOf('/') + 1)
const language = languageOf(name)
const isMarkdown = language === 'markdown'

const preview = shallowRef<FilePreview>()
/** Bei Markdown: der Quelltext statt der Darstellung. */
const showSource = ref(false)
const openFailure = ref('')

const text = computed(() => (preview.value?.kind === 'text' ? preview.value.text : undefined))
const asMarkdown = computed(() => isMarkdown && !showSource.value)

/** `undefined`: Es gibt nichts einzufärben oder darzustellen. */
const job = computed<RenderJob | undefined>(() => {
  if (text.value === undefined) return undefined
  if (asMarkdown.value) return { kind: 'markdown', text: text.value }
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
  () => [text.value, asMarkdown.value],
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
  const blob = new Blob([current.data as Uint8Array<ArrayBuffer>], { type: current.mimeType })
  imageUrl.value = URL.createObjectURL(blob)
})

const megabytes = (bytes: number): string => `${bytes / (1024 * 1024)} MB`

/** „Keine Vorschau“ und warum, falls es etwas zu sagen gibt. */
const nothing = computed<{ reason?: string } | undefined>(() => {
  const current = preview.value
  if (current?.kind === 'none') {
    return {
      reason: current.tooLarge ? `Das Bild ist größer als ${megabytes(PREVIEW_IMAGE_BYTES)}.` : ''
    }
  }
  if (current?.kind === 'unavailable') {
    return {
      reason: {
        missing: 'Diese Datei gibt es nicht (mehr).',
        outside: 'Der Verweis führt zu einem Ziel außerhalb der Umgebung.',
        unreadable: 'Die Datei ließ sich nicht lesen.'
      }[current.reason]
    }
  }
  return imageBroken.value ? { reason: 'Das Bild ließ sich nicht anzeigen.' } : undefined
})
const canOpen = computed(() => preview.value?.kind !== 'unavailable')
const truncated = computed(() => preview.value?.kind === 'text' && preview.value.truncated)

async function openFile(): Promise<void> {
  openFailure.value = ''
  const failure = await window.minimap.openFile(props.path).catch(String)
  if (failure) openFailure.value = `Ließ sich nicht öffnen: ${failure}`
}

// Ein Link darf das Fenster nie wegführen. Nur Adressen aus dem Netz haben ein
// Ziel; die gibt der Hauptprozess nach eigener Prüfung an den Browser.
function followLink(event: MouseEvent): void {
  const link = (event.target as Element).closest('a')
  if (!link) return
  event.preventDefault()
  const address = link.getAttribute('href')
  if (event.type === 'click' && address) window.open(address)
}

function onKeydown(event: KeyboardEvent): void {
  // Liegt ein Dialog über dieser Ansicht, gehört Esc ihm.
  if (event.key !== 'Escape' || event.defaultPrevented || !props.active) return
  // In der geteilten Ansicht schließt Esc nur diese Hälfte.
  if (terminals.dialogOpen || terminals.pickerOpen) return
  if (props.split) emit('close')
  else emit('back')
}

let unsubscribe: (() => void) | undefined
onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  unsubscribe = window.minimap.onPreviewUpdate((update) => {
    // Kann noch zur vorigen Datei gehören oder zur anderen Hälfte.
    if (update.slot !== props.half || update.path !== props.path) return
    preview.value = update.preview
    openFailure.value = ''
  })
  window.minimap.showPreview(props.half, props.path)
})
// Vor der nächsten Vorschau, sonst beendete diese deren Beobachtung.
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  unsubscribe?.()
  window.minimap.showPreview(props.half)
  renderer.close()
  dropImage()
})
</script>

<template>
  <div class="file-preview">
    <header class="bar">
      <button type="button" class="button back" title="Zurück zum Raster" @click="emit('back')">
        ◀ Raster
      </button>
      <h1 class="name" :title="name">{{ name }}</h1>
      <span class="path" :title="path">{{ path }}</span>
      <div v-if="isMarkdown && text !== undefined" class="modes" role="group" aria-label="Ansicht">
        <button type="button" class="button" :aria-pressed="!showSource" @click="showSource = false">
          Gerendert
        </button>
        <button type="button" class="button" :aria-pressed="showSource" @click="showSource = true">
          Quelltext
        </button>
      </div>
      <SplitSessionButton class="split-end" />
      <button
        v-if="split"
        type="button"
        class="button close"
        title="Diese Hälfte schließen"
        aria-label="Diese Hälfte schließen"
        @click="emit('close')"
      >
        ✕
      </button>
    </header>
    <p v-if="truncated" class="banner">
      Die Datei ist groß. Hier steht nur der Anfang ({{ megabytes(PREVIEW_TEXT_BYTES) }}).
      <button type="button" class="button" @click="openFile">Im Standardprogramm öffnen</button>
    </p>
    <p v-if="openFailure" class="banner" role="alert">{{ openFailure }}</p>
    <div class="body" tabindex="0" aria-label="Inhalt der Datei">
      <p v-if="!preview" class="notice">Datei wird gelesen …</p>
      <div v-else-if="nothing" class="nothing">
        <p>Keine Vorschau</p>
        <p v-if="nothing.reason" class="notice">{{ nothing.reason }}</p>
        <button v-if="canOpen" type="button" class="button" @click="openFile">
          Im Standardprogramm öffnen
        </button>
      </div>
      <div v-else-if="preview.kind === 'image'" class="image">
        <img
          v-if="imageUrl"
          :src="imageUrl"
          :alt="name"
          draggable="false"
          @error="imageBroken = true"
        />
      </div>
      <!-- Das HTML ist maskiert, siehe `preview/markdown.ts` und `preview/highlight.ts`. -->
      <article
        v-else-if="asMarkdown && html !== undefined"
        class="markdown"
        @click="followLink"
        @auxclick="followLink"
        v-html="html"
      ></article>
      <p v-else-if="asMarkdown && pending" class="notice">Wird dargestellt …</p>
      <div v-else-if="html !== undefined" class="code" v-html="html"></div>
      <pre v-else class="code">{{ text }}</pre>
    </div>
  </div>
</template>

<style scoped>
.file-preview {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.bar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 14px;
  height: var(--header-height);
  box-sizing: border-box;
  padding: 0 12px;
  overflow: hidden;
  white-space: nowrap;
  background: #252526;
  border-top: 4px solid #3c3c3c;
}

.back,
.close,
.modes {
  flex-shrink: 0;
}

.split-end {
  margin-left: auto;
}

.name {
  max-width: 40ch;
  margin: 0;
  overflow: hidden;
  font-size: 14px;
  text-overflow: ellipsis;
}

.path {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: #9d9d9d;
  font-size: 12px;
  text-overflow: ellipsis;
}

.modes {
  display: flex;
  gap: 2px;
  margin-left: auto;
}

.modes .button[aria-pressed='true'] {
  background: #264f78;
}

.banner {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  margin: 0;
  padding: 8px 16px;
  overflow-wrap: anywhere;
  border-bottom: 1px solid #3c3c3c;
}

.body {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.notice {
  margin: 0;
  color: #9d9d9d;
}

.body > .notice {
  padding: 16px;
}

.nothing {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 64px 24px;
  text-align: center;
}

.nothing p {
  margin: 0;
}

.image {
  padding: 16px;
}

/* Kariert, damit man auch dunkle Bilder ohne Hintergrund sieht. */
.image img {
  display: block;
  max-width: 100%;
  margin: 0 auto;
  background: repeating-conic-gradient(#3a3a3a 0 25%, #2a2a2a 0 50%) 0 0 / 16px 16px;
}

.code,
.code :deep(pre),
.markdown :deep(code) {
  font-family: Menlo, monospace;
  font-size: 12px;
}

pre.code,
.code :deep(pre) {
  width: max-content;
  min-width: 100%;
  min-height: 100%;
  box-sizing: border-box;
  margin: 0;
  padding: 12px 16px;
  tab-size: 4;
}

.code {
  height: 100%;
}

.markdown {
  max-width: 90ch;
  padding: 8px 24px 32px;
  overflow-wrap: break-word;
  line-height: 1.6;
}

.markdown :deep(a) {
  color: #4daafc;
}

/* Ohne Ziel: Diesem Link folgt die App nicht. */
.markdown :deep(a:not([href])) {
  text-decoration: underline dotted;
}

.markdown :deep(h1),
.markdown :deep(h2) {
  padding-bottom: 4px;
  border-bottom: 1px solid #3c3c3c;
}

.markdown :deep(pre) {
  padding: 10px 12px;
  overflow: auto;
  background: #181818 !important;
  border-radius: 6px;
}

.markdown :deep(:not(pre) > code) {
  padding: 1px 4px;
  background: #2d2d2d;
  border-radius: 4px;
}

.markdown :deep(table) {
  display: block;
  overflow: auto;
  border-collapse: collapse;
}

.markdown :deep(th),
.markdown :deep(td) {
  padding: 4px 10px;
  border: 1px solid #3c3c3c;
}

.markdown :deep(blockquote) {
  margin-left: 0;
  padding-left: 12px;
  color: #9d9d9d;
  border-left: 3px solid #4b4b4b;
}

.markdown :deep(.image-note) {
  padding: 1px 6px;
  color: #9d9d9d;
  font-size: 12px;
  border: 1px dashed #5a5a5a;
  border-radius: 4px;
}
</style>
