/** Ein Auftrag an den Arbeits-Thread der Vorschau und seine Antwort. */
import type { Language } from '../../../shared/i18n'

/**
 * `uiLanguage`: die Sprache der Oberfläche für Text, den die Darstellung selbst
 * einfügt (Eigenschaften, Bild, Diagramm). Der Arbeits-Thread kennt sie sonst nicht.
 */
export type RenderJob =
  | { kind: 'markdown'; text: string; uiLanguage: Language }
  /** Welche Sprache zur Datei passt, bestimmt der Arbeits-Thread; ohne eine bleibt der Text ohne Farben. */
  | { kind: 'code'; text: string; fileName: string }
  /** Viele Texte auf einmal, etwa die Nachrichten einer Session. */
  | { kind: 'markdowns'; texts: string[]; uiLanguage: Language }

/** Ohne `html` ging es nicht. Bei `markdowns`: je Text eins, an seiner Stelle. */
export interface RenderResult {
  html?: string
  htmls?: (string | undefined)[]
}
