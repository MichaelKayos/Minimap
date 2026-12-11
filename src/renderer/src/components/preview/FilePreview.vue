<script setup lang="ts">
import { appShortcut as shortcut } from '../../app/shortcut'
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useTemplateRef,
  watch
} from 'vue'
import { isHtmlFile, PREVIEW_TEXT_BYTES, type FilePreview } from '../../../../shared/explorer'
import type { PaneId } from '../../../../shared/pane'
import { previewSlots } from '../../frame/pane-slots'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { usePaneHandle } from '../../composables/use-pane-handle'
import { fileMention, visibleName } from '../../terminal/mention'
import type { CanvasMode } from '../../canvas/notice'
import { createEditorSession } from '../../composables/use-editor-session'
import type { Notice } from '../../composables/use-edit-model'
import { handlesEscape, leaveKind } from '../../preview/escape'
import {
  canvasBannerKey,
  clampSelection,
  htmlFor,
  isCanvasUsable,
  isMarkdownName,
  isOwnUpdate,
  isRenderPending,
  isTruncated,
  megabytes,
  renderJobOf,
  savesOnRequest,
  shownText,
  showsCanvas,
  showsModeSwitch,
  type Rendered
} from '../../preview/file-view'
import { jumpScroll, type CaretSpot } from '../../preview/line-target'
import { createRenderer } from '../../preview/renderer'
import { htmlModeOf } from '../../preview/html-mode'
import { useEditingStore } from '../../stores/editing'
import { useEntryMenuStore } from '../../stores/entry-menu'
import { useViewStore } from '../../stores/view'
import MaximizeButton from '../frame/MaximizeButton.vue'
import AppIcon from '../ui/AppIcon.vue'
import FileGlyph from '../explorer/FileGlyph.vue'
import FilePreviewContent from './FilePreviewContent.vue'
import SplitSessionButton from '../sessions/SplitSessionButton.vue'
import { api } from '../../app/api'
import { useExternalOpen } from '../../composables/use-external-open'
import { useWindowKey } from '../../composables/use-window-key'
import { followCommands } from '../../menus/window-commands'

/**
 * Eine Datei der Umgebung. Text, den die Vorschau ganz lesen kann, ist selbst der
 * Editor; alles andere ist nur zum Lesen. Für jede Datei entsteht die Ansicht
 * neu. Der Inhalt ist nicht vertrauenswürdig.
 */
// Erst beim Öffnen einer Canvas: vue-flow gehört nicht in den Start.
const CanvasView = defineAsyncComponent(() => import('../canvas/CanvasView.vue'))
// Erst bei einer HTML-Datei: Rahmen und Leiste gehören nicht in den Start.
const HtmlView = defineAsyncComponent(() => import('./HtmlView.vue'))

const props = withDefaults(
  defineProps<{
    path: string
    /** In welchem Feld des Hauptbereichs die Datei steht: seine ID, auch der Slot der Vorschau. */
    pane: PaneId
    /** Der Hauptbereich ist geteilt: Die Kopfzeile bekommt ein ✕. */
    split?: boolean
    /** Nur das aktive Feld reagiert auf die Tastatur. */
    active?: boolean
    /** Raster ist bereits in der gemeinsamen Kopfzeile erreichbar. */
    sharedToolbar?: boolean
  }>(),
  { split: false, active: true }
)
const emit = defineEmits<{ back: []; close: [] }>()

const entryMenu = useEntryMenuStore()
const handle = usePaneHandle(() => props.pane)
const t = useMessages()
const mainView = useViewStore()
const edits = useEditingStore()
const name = props.path.slice(props.path.lastIndexOf('/') + 1)
const label = visibleName(name)
const pathLabel = visibleName(props.path)
const isMarkdown = isMarkdownName(name)
const isCanvas = name.toLowerCase().endsWith('.canvas')
const isHtml = isHtmlFile(name)

const preview = shallowRef<FilePreview>()
/** Bei Markdown und HTML: der Quelltext statt der Darstellung. */
const showSource = ref(false)
/** Das Öffnen im Standardprogramm: läuft es noch, und warum es nicht ging. */
const { opening, failure: openFailure, label: openLabel, open: openExternally } = useExternalOpen()

/** Der Text im Editor und was beim Speichern und bei Änderungen von außen gilt. */
const session = createEditorSession({
  path: props.path,
  name: label,
  save: (request) => edits.savePreview(request),
  confirmOverwrite: () => edits.askOverwrite(label),
  show(shown) {
    preview.value = shown
    openFailure.value = ''
  },
  autoSave: () => edits.autoSave
})
const { model, guard, saveNow } = session
// Eine Canvas schreibt nur die Canvas-Ansicht, nie der Texteditor: sonst schrieben zwei in dieselbe Datei.
const editable = computed(() => !isCanvas && model.editing.value)
const dirty = model.dirty
const content = useTemplateRef('content')

const text = computed(() => shownText(editable.value, model.draft.value, preview.value))
const asMarkdown = computed(() => isMarkdown && !showSource.value)
/** Bei HTML: Rahmen, „zu groß“ oder Quelltext; sonst `undefined`. */
const htmlMode = computed(() => (isHtml ? htmlModeOf(preview.value, showSource.value) : undefined))
/** Die Adresse des Rahmens, solange er zu sehen ist. */
const frameUrl = computed(() => (htmlMode.value?.show === 'frame' ? htmlMode.value.url : undefined))
const htmlTooLarge = computed(() => htmlMode.value?.show === 'too-large')
/** Der Text ist zu sehen (als Code oder Markdown), nicht der Rahmen oder „zu groß“. */
const showsText = computed(() => htmlMode.value === undefined || htmlMode.value.show === 'source')

/** Wie die Canvas-Ansicht ihre Datei sieht; ohne brauchbaren Stand zeigt die Vorschau den Quelltext. */
const canvasMode = ref<CanvasMode>('loading')
const canvasUsable = computed(() => isCanvasUsable(canvasMode.value))
/** Die Canvas steht an Stelle von Text und Bild. */
const showCanvas = computed(() => showsCanvas(isCanvas, showSource.value, canvasMode.value))
const canvasBanner = computed(() => {
  const key = canvasBannerKey(isCanvas, showSource.value, canvasMode.value)
  return key ? t.value.files.canvas[key] : undefined
})
const modeSwitch = computed(() =>
  showsModeSwitch({
    rendersText: isMarkdown || isHtml,
    hasText: text.value !== undefined,
    isCanvas,
    canvasUsable: canvasUsable.value
  })
)

const noticeText = computed(() => {
  const texts: Record<Notice, string> = t.value.files.editing.notice
  return model.notice.value ? texts[model.notice.value] : ''
})

// Wird es eingeschaltet, während es Änderungen gibt, speichert es auch diese.
watch(
  () => edits.autoSave,
  (on) => session.autoSaveChanged(on)
)

/** Der Hauptprozess meldet jeden neuen Stand der Datei. */
function received(update: FilePreview): void {
  const field = content.value?.area
  const caret =
    field && document.activeElement === field ? { start: field.selectionStart, end: field.selectionEnd } : undefined
  model.accept(update)
  // Auch wenn der Editor den Stand nicht übernimmt: Bis hier war nichts zu sehen.
  if (!preview.value) preview.value = update
  openFailure.value = ''
  // Lädt der Editor nach, rückt die Schreibmarke so wenig wie möglich.
  if (caret) {
    void nextTick(() => {
      const area = content.value?.area
      const { start, end } = clampSelection(caret, area?.value.length ?? 0)
      area?.setSelectionRange(start, end)
    })
  }
}

const body = useTemplateRef<HTMLElement>('body')
/** Ein Sprung zur Zeile, der auf dieses Feld wartet (terminal/60). */
const jump = computed(() => mainView.jumpOf(props.pane))

/** Rollt die Vorschau so, dass die Marke im oberen Drittel steht; gemessen wird hier, gerechnet in `jumpScroll`. */
function scrollToCaret(spot: CaretSpot): void {
  const field = content.value?.area?.getBoundingClientRect()
  const view = body.value
  if (!field || !view) return
  const frame = view.getBoundingClientRect()
  const scroll = jumpScroll(spot, field, {
    top: frame.top,
    left: frame.left,
    scrollTop: view.scrollTop,
    scrollLeft: view.scrollLeft,
    width: view.clientWidth,
    height: view.clientHeight
  })
  view.scrollTop = scroll.top
  view.scrollLeft = scroll.left
}

/**
 * Springt zur Zeile, sobald die Vorschau dieser Datei steht, und nur einmal:
 * Danach bewegt sich die Schreibmarke frei, und ein Neuladen springt nicht
 * zurück. Ohne Editor (Leseansicht, Bild, Canvas, nur zum Lesen) verfällt das
 * Ziel still.
 */
async function jumpToLine(): Promise<void> {
  const target = jump.value
  if (target?.path !== props.path || !preview.value) return
  await nextTick()
  if (jump.value !== target) return
  mainView.takeJump(props.pane, target)
  const spot = content.value?.place(target)
  if (spot) scrollToCaret(spot)
}
watch([jump, preview], () => void jumpToLine(), { immediate: true })

/** `undefined`: Es gibt nichts einzufärben oder darzustellen. */
const job = computed(() =>
  showsText.value
    ? renderJobOf({ text: text.value, asMarkdown: asMarkdown.value, fileName: name, uiLanguage: currentLanguage() })
    : undefined
)

/**
 * Das letzte Ergebnis. Ändert sich die Datei, bleibt es stehen, bis das neue da
 * ist. So springt die Ansicht nicht.
 */
const rendered = shallowRef<Rendered>()
const renderedHtml = computed(() => htmlFor(rendered.value, job.value))
/** Die Darstellung steht noch aus. Beim Code ist so lange der reine Text zu sehen. */
const pending = computed(() => isRenderPending(rendered.value, job.value))

const renderer = createRenderer(({ kind }, result) => {
  if (text.value !== undefined) rendered.value = { kind, ...result }
})
watch(
  // Auch die Sprache: Die Darstellung fügt eigenen Text ein (Eigenschaften, Bild).
  // Bei HTML auch der Wechsel zum Quelltext: Erst dann gibt es Code einzufärben.
  () => [text.value, asMarkdown.value, showsText.value, currentLanguage()],
  () => {
    // Ist die Datei weg oder kein Text mehr, gilt auch das Dargestellte nicht mehr.
    if (text.value === undefined) rendered.value = undefined
    if (job.value) renderer.render(job.value)
  }
)

// Der Rahmen zeigt die ganze Datei, „zu groß“ sagt selbst warum.
const truncated = computed(() => showsText.value && isTruncated(preview.value))

function openFile(): void {
  void openExternally(props.path)
}

/** Zurück zur Übersicht oder, in der geteilten Ansicht, dieses Feld schließen. Eine Canvas mit ungeschriebenen Änderungen fragt im Store (`registerLeaveGuard`). */
function leave(how: 'back' | 'close' = leaveKind(props.split)): void {
  if (how === 'close') emit('close')
  else emit('back')
}

function onKeydown(event: KeyboardEvent): void {
  // Liegt ein Overlay über dieser Ansicht, gehört Esc ihm (`useWindowKey`). Esc
  // schließt nie ein Feld (app-rahmen/41): Es führt zurück zum Raster.
  if (!handlesEscape(event, props.active)) return
  // Ein vergrößertes Feld stellt zuerst die Anordnung wieder her (app-rahmen/42).
  if (mainView.restore()) {
    event.preventDefault()
    return
  }
  // Sonst schlösse dieses Esc eine Rückfrage, die dabei erst aufgeht.
  event.preventDefault()
  leave('back')
}

// Rückte ihr Feld an einen anderen Platz, gelten ihre Änderungen weiter.
const held = edits.take(props.path)
if (held) model.restore(held)

let unsubscribe: (() => void) | undefined
let unsubscribeSave: (() => void) | undefined
useWindowKey(onKeydown)
onMounted(() => {
  edits.register(props.pane, guard)
  unsubscribe = api.preview.onUpdate((update) => {
    // Kann noch zur vorigen Datei gehören oder zu einem anderen Feld.
    if (!isOwnUpdate(update, { pane: props.pane, path: props.path })) return
    received(update.preview)
  })
  // Nur das aktive Feld reagiert auf Cmd+S.
  unsubscribeSave = followCommands({
    save: () => {
      if (savesOnRequest(props.active, editable.value)) void saveNow()
    }
  })
  previewSlots.claim(props.pane, guard)
  api.preview.show({ slot: props.pane, path: props.path })
})
// Vor der nächsten Vorschau, sonst beendete diese deren Beobachtung.
onBeforeUnmount(() => {
  unsubscribe?.()
  unsubscribeSave?.()
  session.dispose()
  edits.unregister(props.pane, guard)
  // Hat eine neue Ansicht desselben Feldes den Slot schon genommen, bleibt ihr Wächter (`pane-slots.ts`).
  if (previewSlots.release(props.pane, guard)) api.preview.show({ slot: props.pane })
  renderer.close()
})
</script>

<template>
  <div class="file-preview">
    <header class="bar" :class="{ 'active-pane': split && active }" v-bind="handle">
      <button
        v-if="!sharedToolbar"
        type="button"
        class="button back"
        :title="shortcut.titled(t.files.preview.backTitle, 'go-backToGrid')"
        @click="leave('back')"
      >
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
        <p class="path-line">
          <span v-if="dirty" class="unsaved">{{ t.files.editing.unsavedWord }} ·</span>
          <bdi class="path" :title="pathLabel">{{ pathLabel }}</bdi>
        </p>
      </div>
      <div class="preview-actions">
        <div v-if="modeSwitch" class="modes" role="group" :aria-label="t.files.preview.view">
          <button type="button" class="button" :aria-pressed="!showSource" @click="showSource = false">
            {{ t.files.preview.rendered }}
          </button>
          <button type="button" class="button" :aria-pressed="showSource" @click="showSource = true">
            {{ t.files.preview.source }}
          </button>
        </div>
        <SplitSessionButton :pane="pane" />
        <MaximizeButton :pane="pane" />
        <button
          type="button"
          class="button more"
          :title="t.files.preview.more"
          :aria-label="t.files.preview.more"
          aria-haspopup="menu"
          @click="entryMenu.showEntryMenu(path, fileMention(path), false)"
        >
          <AppIcon name="more" />
        </button>
        <button
          v-if="split"
          type="button"
          class="button quiet square close"
          data-closes-pane
          :title="t.files.preview.closePane"
          :aria-label="t.files.preview.closePane"
          @click="leave('close')"
        >
          <AppIcon name="close" />
        </button>
      </div>
    </header>
    <p v-if="truncated" class="banner notice-banner">
      {{ t.files.preview.truncated(megabytes(PREVIEW_TEXT_BYTES)) }}
      <button type="button" class="button" :disabled="opening" :aria-busy="opening" @click="openFile">
        {{ openLabel }}
      </button>
    </p>
    <p v-if="openFailure" class="banner notice-banner" role="alert">{{ t.files.preview.openFailed(openFailure) }}</p>
    <p v-if="model.notice.value" class="banner notice-banner" role="alert">
      {{ noticeText }}
      <button type="button" class="button" @click="session.reloadFromDisk">{{ t.files.editing.reload }}</button>
      <button type="button" class="button" @click="session.keepMine">{{ t.files.editing.keepMine }}</button>
    </p>
    <p v-if="model.failure.value" class="banner notice-banner failure" role="alert">
      {{ t.files.editing.saveFailed(model.failure.value) }}
    </p>
    <p v-if="canvasBanner" class="banner notice-banner">{{ canvasBanner }}</p>
    <div
      ref="body"
      class="body"
      :class="{ 'has-canvas': showCanvas, 'has-frame': frameUrl }"
      tabindex="0"
      :aria-label="t.files.preview.content"
    >
      <!-- Bleibt auch hinter dem Quelltext stehen, damit eine wieder gültige Datei sich zeigt. -->
      <CanvasView
        v-if="isCanvas"
        v-show="showCanvas"
        :path="path"
        :pane="pane"
        :active="active"
        @mode="canvasMode = $event"
        @close="leave()"
      />
      <HtmlView v-if="frameUrl" :url="frameUrl" :title="t.files.preview.frameTitle(label)" :pane="pane" :path="path" />
      <FilePreviewContent
        v-else-if="!showCanvas"
        ref="content"
        :preview="preview"
        :editable="editable"
        :label="label"
        :text="text"
        :as-markdown="asMarkdown"
        :html="renderedHtml"
        :pending="pending"
        :html-too-large="htmlTooLarge"
        :opening="opening"
        @open="openFile"
        @input="session.input"
      />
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

.path-line {
  display: flex;
  gap: 4px;
  min-width: 0;
  margin: 3px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

.unsaved {
  flex: none;
  color: var(--text);
}

.path {
  display: block;
}

/* Unter 390 px bleibt der Name; „ungespeichert“ und der Pfad fallen weg wie Model und Ort einer Session. */
@container (max-width: 390px) {
  .path-line {
    display: none;
  }
}

/* Aktiv, wenn mehr als ein Feld offen ist: dieselbe Hervorhebung wie die Kopfzeile einer Session. */
.bar.active-pane {
  background: var(--accent-bg);
  box-shadow: inset 0 2px var(--accent);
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

/* Gegen das Polster der Zeile: Schließen bleibt quadratisch (.square). */
.preview-actions .close {
  padding: 0;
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

.body {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

/* Die Canvas pannt und zoomt selbst, der Rahmen rollt selbst. */
.body.has-canvas,
.body.has-frame {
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

.banner .button {
  white-space: normal;
}

.image {
  padding: 16px;
}

/* Nummern und Code nebeneinander, Zeile für Zeile auf gleicher Höhe. */
.numbered {
  display: flex;
  width: max-content;
  min-width: 100%;
  min-height: 100%;
  background: var(--base);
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
