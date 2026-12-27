/** Ein Auftrag an den Arbeits-Thread der Vorschau und seine Antwort. */
import type { Language } from '../../../shared/i18n'
import type { MarkdownBlock } from './markdown-blocks'

/**
 * `uiLanguage`: die Sprache der Oberfläche für Text, den die Darstellung selbst
 * einfügt (Eigenschaften, Bild, Diagramm). Der Arbeits-Thread kennt sie sonst nicht.
 */
export type RenderJob =
  | { kind: 'markdown'; profile: 'file' | 'ticket'; text: string; uiLanguage: Language; deferDiagrams?: boolean }
  /** Welche Sprache zur Datei passt, bestimmt der Arbeits-Thread; ohne eine bleibt der Text ohne Farben. */
  | { kind: 'code'; text: string; fileName: string }
  /** Viele Texte auf einmal, etwa die Nachrichten einer Session. */
  | { kind: 'markdowns'; profile: 'chat' | 'ticket' | 'canvas'; texts: string[]; uiLanguage: Language }

/** Ohne `html` ging es nicht. Bei `markdowns`: je Text eins, an seiner Stelle. */
export interface RenderResult {
  html?: string
  /** Nur die Markdown-Datei erhält Quellbereiche. */
  blocks?: MarkdownBlock[]
  htmls?: (string | undefined)[]
}

/** Eine verspätete Antwort gehört immer noch zu ihrem ursprünglichen Auftrag. */
export interface RenderRequest {
  id: number
  job: RenderJob
}

export interface RenderReply {
  id: number
  result: RenderResult
}
