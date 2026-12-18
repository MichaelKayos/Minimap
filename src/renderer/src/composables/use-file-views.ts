import { computed, ref } from 'vue'
import type { FilePreview } from '../../../shared/explorer'
import type { ReaderSettings, SettingValue } from '../../../shared/settings'
import type { CanvasMode } from '../canvas/notice'
import { fileViewOf, shownText } from '../preview/file-view'
import type { Notice } from './use-edit-model'
import { useRenderedPreview } from './use-rendered-preview'

type MarkdownMode = SettingValue<'markdownMode'>

interface FileViewInputs {
  /** Der Dateiname, nach dem sich die Art richtet. */
  name: string
  preview: () => FilePreview | undefined
  /** Der Editor nimmt Eingaben an (`model.editing`). */
  editing: () => boolean
  draft: () => string
  /** Wie Markdown sich zuerst zeigt (Einstellung `markdownMode`). */
  mode: MarkdownMode
  /** Die Frage zur Änderung von außen (`model.notice`). */
  notice: () => Notice | undefined
  /** Wie gelesenes Markdown aussieht (Einstellung `markdownReader`). */
  reader: () => ReaderSettings
}

/**
 * Wie die Vorschau eine Datei zeigt (infrastructure/24): Umschalter für Quelltext, Art des Markdowns
 * und Stand der Canvas als Zustand, dazu die Darstellung. Was daraus folgt, entscheidet
 * `fileViewOf` in `preview/file-view.ts` (infrastructure/27).
 */
export function useFileViews(inputs: FileViewInputs) {
  /** Bei Markdown und HTML: der Quelltext statt der Darstellung. */
  const showSource = ref(false)
  const mode = ref(inputs.mode)
  /** Wie die Canvas-Ansicht ihre Datei sieht; ohne brauchbaren Stand zeigt die Vorschau den Quelltext. */
  const canvasMode = ref<CanvasMode>('loading')
  const view = computed(() =>
    fileViewOf({
      name: inputs.name,
      preview: inputs.preview(),
      editing: inputs.editing(),
      mode: mode.value,
      showSource: showSource.value,
      canvasMode: canvasMode.value,
      notice: inputs.notice(),
      reader: inputs.reader()
    })
  )
  const { isMarkdown, isCanvas, isHtml } = view.value
  const editable = computed(() => view.value.editable)
  const paged = computed(() => view.value.paged)
  const text = computed(() => (paged.value ? undefined : shownText(editable.value, inputs.draft(), inputs.preview())))
  const asMarkdown = computed(() => view.value.asMarkdown)
  const rendersText = computed(() => view.value.rendersText)
  const rendered = useRenderedPreview(text, asMarkdown, inputs.name, 'file', rendersText)
  /** Für den Fortschritt der Aufgaben: der Quelltext, sobald das Markdown gerendert ist. */
  const taskSource = computed(() =>
    asMarkdown.value && rendered.html.value ? rendered.renderedSource.value : undefined
  )

  return {
    isMarkdown,
    isCanvas,
    isHtml,
    showSource,
    mode,
    canvasMode,
    editable,
    paged,
    text,
    asMarkdown,
    markdownSource: computed(() => view.value.markdownSource),
    frameUrl: computed(() => view.value.frameUrl),
    htmlTooLarge: computed(() => view.value.htmlTooLarge),
    showCanvas: computed(() => view.value.showCanvas),
    canvasBanner: computed(() => view.value.canvasBanner),
    modeSwitch: computed(() => view.value.modeSwitch),
    truncated: computed(() => view.value.truncated),
    noticeText: computed(() => view.value.noticeText),
    readerPresentation: computed(() => view.value.readerPresentation),
    renderedHtml: rendered.html,
    pending: rendered.pending,
    blocks: rendered.blocks,
    renderedSource: rendered.renderedSource,
    taskSource
  }
}
