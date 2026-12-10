/**
 * Was die Dateivorschau zeigt und wann: Hinweise, Umschalter, Canvas oder Text,
 * Zeilennummern und der Auftrag an den Arbeits-Thread. Reine Entscheidungen
 * ohne Oberfläche.
 */
import { PREVIEW_HTML_BYTES, type FilePreview } from '../../../shared/explorer'
import type { Language } from '../../../shared/i18n'
import type { CanvasMode } from '../composables/use-canvas-document'
import { lineCount } from './line-count'
import type { RenderJob } from './render-job'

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
export const isTruncated = (preview: FilePreview | undefined): boolean =>
  preview?.kind === 'text' && preview.truncated

/** Der Text, den die Ansicht zeigt: im Editor der Entwurf, sonst der der Datei. */
export function shownText(editable: boolean, draft: string, preview: FilePreview | undefined): string | undefined {
  if (editable) return draft
  return preview?.kind === 'text' ? preview.text : undefined
}

/** Die Canvas-Ansicht hat einen brauchbaren Stand oder ist dabei, ihn zu laden. */
export const isCanvasUsable = (mode: CanvasMode): boolean =>
  mode === 'loading' || mode === 'edit' || mode === 'readOnly'

/** Die Canvas steht an Stelle von Text und Bild. */
export const showsCanvas = (isCanvas: boolean, showSource: boolean, mode: CanvasMode): boolean =>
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
  mode: CanvasMode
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
export const isMarkdownName = (fileName: string): boolean => /\.(md|markdown)$/i.test(fileName)

/** `undefined`: Es gibt nichts einzufärben oder darzustellen. */
export function renderJobOf(input: {
  text: string | undefined
  asMarkdown: boolean
  fileName: string
  uiLanguage: Language
}): RenderJob | undefined {
  if (input.text === undefined) return undefined
  if (input.asMarkdown) return { kind: 'markdown', text: input.text, uiLanguage: input.uiLanguage }
  return { kind: 'code', text: input.text, fileName: input.fileName }
}

/** Das letzte Ergebnis. */
export interface Rendered {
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
export function clampSelection(
  caret: { start: number; end: number },
  length: number
): { start: number; end: number } {
  return { start: Math.min(caret.start, length), end: Math.min(caret.end, length) }
}

/** Ein Stand der Datei, der zu dieser Ansicht gehört, nicht zur vorigen Datei oder anderen Hälfte. */
export const isOwnUpdate = (
  update: { slot: string; path: string },
  own: { half: string; path: string }
): boolean => update.slot === own.half && update.path === own.path

/** Cmd+S gilt nur der aktiven Hälfte, und nur wenn es etwas zu speichern gibt. */
export const savesOnRequest = (active: boolean, editable: boolean): boolean => active && editable
