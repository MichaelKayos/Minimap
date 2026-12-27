import type { MarkdownBlock } from './markdown-blocks'
/**
 * Was die Dateivorschau zeigt und wann: Hinweise, Umschalter, Canvas oder Text,
 * Zeilennummern und der Auftrag an den Arbeits-Thread. Reine Entscheidungen
 * ohne Oberfläche.
 */
import {
  entryName,
  isHtmlFile,
  isMarkdownName,
  PREVIEW_HTML_BYTES,
  type FilePreview,
  type FileSaveResult
} from '../../../shared/explorer'
import type { Language, Messages } from '../../../shared/i18n'
import type { ReaderSettings, SettingValue } from '../../../shared/settings'
import { m } from '../composables/use-i18n'
import type { PaneBanner } from '../frame/plugin-slots'
import { visibleName } from '../terminal/mention'
import { htmlModeOf } from './html-mode'
import { lineCount } from './line-count'
import { readerStyle } from './reader-style'
import type { RenderJob } from './render-job'

/** Die Namen einer Datei in der Vorschau: ihr Name und, für die Anzeige, Name und Pfad mit „�“ für unsichere Zeichen. */
export function previewNames(path: string): { name: string; label: string; pathLabel: string } {
  const name = entryName(path)
  return { name, label: visibleName(name), pathLabel: visibleName(path) }
}

/** `1048576` Byte als „1 MB“. */
export const megabytes = (bytes: number): string => `${bytes / (1024 * 1024)} MB`

/** Die Texte für „Keine Vorschau“. */
interface NothingTexts {
  imageTooLarge(size: string): string
  htmlTooLarge(size: string): string
  missing: string
  outside: string
  unreadable: string
  imageBroken: string
}

/** „Keine Vorschau“ und warum, falls es etwas zu sagen gibt. `undefined`: Es gibt eine Vorschau. */
export function nothingOf(input: {
  preview: FilePreview | undefined
  /** Ungespeicherte Änderungen bleiben im Editor, was die Datei auch wird. */
  editable: boolean
  imageBroken: boolean
  imageLimit: number
  /** Eine HTML-Datei ist zu groß für den Rahmen (`htmlModeOf`); ihr Quelltext ist hinter dem Umschalter. */
  htmlTooLarge?: boolean | undefined
  texts: NothingTexts
}): { reason?: string } | undefined {
  if (input.editable) return undefined
  const { preview, texts } = input
  if (input.htmlTooLarge) return { reason: texts.htmlTooLarge(megabytes(PREVIEW_HTML_BYTES)) }
  if (preview?.kind === 'none') {
    return { reason: preview.tooLarge ? texts.imageTooLarge(megabytes(input.imageLimit)) : '' }
  }
  if (preview?.kind === 'unavailable') {
    return { reason: { missing: texts.missing, outside: texts.outside, unreadable: texts.unreadable }[preview.reason] }
  }
  return input.imageBroken ? { reason: texts.imageBroken } : undefined
}

/** Das Standardprogramm lässt sich nur für etwas anbieten, das es gibt. */
export const canOpenExternally = (preview: FilePreview | undefined): boolean => preview?.kind !== 'unavailable'

export const isImageShown = (preview: FilePreview | undefined, editable: boolean): boolean =>
  !editable && preview?.kind === 'image'

/** Nur der Anfang des Textes ist da: kein Editor, aber ein Hinweis. */
export const isTruncated = (preview: FilePreview | undefined): boolean => preview?.kind === 'text' && preview.truncated

/** Der Text, den die Ansicht zeigt: im Editor der Entwurf, sonst der der Datei. */
export function shownText(editable: boolean, draft: string, preview: FilePreview | undefined): string | undefined {
  if (editable) return draft
  return preview?.kind === 'text' ? preview.text : undefined
}

/**
 * In welchem Stand die eigene Ansicht einer Inhaltsart ist (erweiterungen/08, etwa die Canvas): Ohne brauchbaren
 * Stand zeigt die Vorschau den Quelltext. Dieselben Stände melden Ansichten von Nutzer-Erweiterungen (erweiterungen/24,
 * `PaneViewMode` der API); dass beide gleich bleiben, prüft `tests/unit/renderer/src/preview/file-view.node.test.ts`.
 */
export type ViewMode = 'loading' | 'edit' | 'readOnly' | 'invalidAtStart' | 'tooLarge' | 'unavailable'

/** Die eigene Ansicht (etwa die Canvas) hat einen brauchbaren Stand oder ist dabei, ihn zu laden. */
export const isCanvasUsable = (mode: ViewMode): boolean => mode === 'loading' || mode === 'edit' || mode === 'readOnly'

/** Die Canvas steht an Stelle von Text und Bild. */
export const showsCanvas = (isCanvas: boolean, showSource: boolean, mode: ViewMode): boolean =>
  isCanvas && !showSource && isCanvasUsable(mode)

/** Der Umschalter Gerendert/Quelltext: bei Markdown oder HTML mit Text und bei einer brauchbaren Canvas. */
export const showsModeSwitch = (input: {
  /** Markdown oder HTML: Text, den die Vorschau auch gerendert zeigt. */
  rendersText: boolean
  hasText: boolean
  isCanvas: boolean
  canvasUsable: boolean
}): boolean => (input.rendersText && input.hasText) || (input.isCanvas && input.canvasUsable)

/** Der Hinweis über der Canvas, wenn sie ihre Datei nicht darstellt. */
export function canvasBannerKey(
  isCanvas: boolean,
  showSource: boolean,
  mode: ViewMode
): 'invalidAtStart' | 'tooLarge' | undefined {
  if (!isCanvas || showSource) return undefined
  if (mode === 'invalidAtStart') return 'invalidAtStart'
  return mode === 'tooLarge' ? 'tooLarge' : undefined
}

/** Die Zeilennummern als ein Text, eine je Zeile. */
export function lineNumbers(text: string | undefined): string {
  if (text === undefined) return ''
  return Array.from({ length: lineCount(text) }, (_, index) => index + 1).join('\n')
}

/**
 * Markdown erkennt die Oberfläche am Namen selbst; die Sprachtabelle von Shiki
 * liegt im Arbeits-Thread (`language.ts`), damit sie nicht im Start steckt.
 */
export { isMarkdownName } from '../../../shared/explorer'

/** `undefined`: Es gibt nichts einzufärben oder darzustellen. */
export function renderJobOf(input: {
  text: string | undefined
  profile: 'file' | 'ticket'
  asMarkdown: boolean
  fileName: string
  uiLanguage: Language
}): RenderJob | undefined {
  if (input.text === undefined) return undefined
  if (input.asMarkdown)
    return { kind: 'markdown', profile: input.profile, text: input.text, uiLanguage: input.uiLanguage }
  return { kind: 'code', text: input.text, fileName: input.fileName }
}

/** Das letzte Ergebnis. */
export interface Rendered {
  source?: string | undefined
  blocks?: MarkdownBlock[]
  kind: RenderJob['kind']
  html?: string
}

/** Das Ergebnis gilt nur für einen Auftrag derselben Art, sonst springt die Ansicht. */
export const htmlFor = (rendered: Rendered | undefined, job: RenderJob | undefined): string | undefined =>
  rendered && rendered.kind === job?.kind ? rendered.html : undefined

/** Die Darstellung steht noch aus. Beim Code ist so lange der reine Text zu sehen. */
export const isRenderPending = (rendered: Rendered | undefined, job: RenderJob | undefined): boolean =>
  !!job && rendered?.kind !== job.kind

/** Die Schreibmarke bleibt in der Auswahl, auch wenn der Text kürzer wurde. */
export function clampSelection(caret: { start: number; end: number }, length: number): { start: number; end: number } {
  return { start: Math.min(caret.start, length), end: Math.min(caret.end, length) }
}

/** Ein Stand der Datei, der zu dieser Ansicht gehört, nicht zur vorigen Datei oder einem anderen Feld. */
export const isOwnUpdate = (update: { slot: string; path: string }, own: { pane: string; path: string }): boolean =>
  update.slot === own.pane && update.path === own.path

/** Scheitert der Aufruf selbst, ist es ein gescheitertes Speichern mit Grund (aus `use-editor-session.ts`, infrastructure/27). */
export function failedSave(error: unknown): FileSaveResult {
  return { ok: false, reason: 'failed', message: error instanceof Error ? error.message : String(error) }
}

/** Cmd+S gilt nur dem aktiven Feld, und nur wenn es etwas zu speichern gibt. */
export const savesOnRequest = (active: boolean, editable: boolean): boolean => active && editable

/** Die Frage zur Änderung von außen (`model.notice`). */
type FileNotice = keyof Messages['files']['editing']['notice']

interface FileViewInput {
  /** Der Dateiname, nach dem sich die Art richtet. */
  name: string
  preview: FilePreview | undefined
  /** Der Editor nimmt Eingaben an (`model.editing`). */
  editing: boolean
  /** Wie Markdown sich gerade zeigt: gelesen, geteilt oder als Quelltext. */
  mode: SettingValue<'markdownMode'>
  /** Bei Markdown und HTML: der Quelltext statt der Darstellung. */
  showSource: boolean
  /** Wie die eigene Ansicht ihre Datei sieht. */
  canvasMode: ViewMode
  /**
   * Die eigene Ansicht der Inhaltsart (die Canvas), solange ihre Erweiterung läuft (`paneKinds`, erweiterungen/08),
   * mit dem Hinweis, wenn sie ihre Datei nicht darstellt; ohne `undefined`.
   */
  ownView: { banner(key: 'invalidAtStart' | 'tooLarge'): PaneBanner } | undefined
  notice: FileNotice | undefined
  /** Wie gelesenes Markdown aussieht (Einstellung `markdownReader`). */
  reader: ReaderSettings
}

/**
 * Wie die Vorschau eine Datei zeigt (aus `use-file-views.ts` gezogen, infrastructure/27): Markdown
 * gelesen, geteilt oder als Quelltext, HTML im Rahmen, als „zu groß“ oder als Quelltext, eine
 * Datei mit eigener Ansicht (Canvas) in ihr oder ohne brauchbaren Stand als Quelltext, alles andere als Text oder
 * Bild. Große Markdown-Dateien liest die Vorschau abschnittsweise (`paged`), nie als ganzen Auftrag.
 * Den gezeigten Text selbst liefert `shownText`, damit nicht jeder Tastendruck alles neu ableitet.
 */
export function fileViewOf(input: FileViewInput) {
  const { showSource, canvasMode } = input
  const kind = fileKindOf(input)
  const { isMarkdown, isCanvas, isHtml, editable, paged, hasText, asMarkdown } = kind
  const banner = canvasBannerKey(isCanvas, showSource, canvasMode)
  const files = m().files
  return {
    isMarkdown,
    isCanvas,
    isHtml,
    editable,
    paged,
    asMarkdown,
    markdownSource: isMarkdown && input.mode !== 'read' && !paged,
    ...htmlViewOf(kind, input.preview, showSource),
    showCanvas: showsCanvas(isCanvas, showSource, canvasMode),
    canvasBanner: banner ? input.ownView?.banner(banner) : undefined,
    modeSwitch: showsModeSwitch({
      rendersText: isMarkdown || isHtml,
      hasText,
      isCanvas,
      canvasUsable: isCanvasUsable(canvasMode)
    }),
    noticeText: input.notice ? files.editing.notice[input.notice] : '',
    readerPresentation: asMarkdown ? { style: readerStyle(input.reader), 'data-reader-theme': input.reader.theme } : {}
  }
}

/** Die Art der Datei und wie ihr Text gelesen wird (Teil von `fileViewOf`). */
function fileKindOf({ name, preview, editing, mode, ownView }: FileViewInput) {
  const isMarkdown = isMarkdownName(name)
  const isCanvas = ownView !== undefined
  // Eine Datei mit eigener Ansicht schreibt nur sie, nie der Texteditor: sonst schrieben zwei in dieselbe Datei.
  const editable = !isCanvas && editing
  const paged = preview?.kind === 'text' && preview.markdownMode
  return {
    isMarkdown,
    isCanvas,
    isHtml: isHtmlFile(name),
    editable,
    paged,
    hasText: !paged && (editable || preview?.kind === 'text'),
    asMarkdown: isMarkdown && (mode !== 'source' || !!paged)
  }
}

/** Bei HTML Rahmen, „zu groß“ oder Quelltext; ob Text zu sehen ist und ob er gekürzt ist (Teil von `fileViewOf`). */
function htmlViewOf(kind: ReturnType<typeof fileKindOf>, preview: FilePreview | undefined, showSource: boolean) {
  const htmlMode = kind.isHtml ? htmlModeOf(preview, showSource) : undefined
  /** Der Text ist zu sehen (als Code oder Markdown), nicht der Rahmen oder „zu groß“. */
  const showsText = htmlMode === undefined || htmlMode.show === 'source'
  return {
    /** Die Adresse des Rahmens, solange er zu sehen ist. */
    frameUrl: htmlMode?.show === 'frame' ? htmlMode.url : undefined,
    htmlTooLarge: htmlMode?.show === 'too-large',
    // Bei HTML erst mit dem Quelltext: Erst dann gibt es Code einzufärben.
    rendersText: showsText && (!kind.isMarkdown || kind.asMarkdown),
    // Der Rahmen zeigt die ganze Datei, „zu groß“ sagt selbst warum.
    truncated: showsText && !kind.paged && isTruncated(preview)
  }
}
