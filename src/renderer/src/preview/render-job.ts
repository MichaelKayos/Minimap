/** Ein Auftrag an den Arbeits-Thread der Vorschau und seine Antwort. */
export type RenderJob =
  | { kind: 'markdown'; text: string }
  | { kind: 'code'; text: string; language: string }
  /** Viele Texte auf einmal, etwa die Nachrichten einer Session. */
  | { kind: 'markdowns'; texts: string[] }

/** Ohne `html` ging es nicht. Bei `markdowns`: je Text eins, an seiner Stelle. */
export interface RenderResult {
  html?: string
  htmls?: (string | undefined)[]
}
