/** Ein Auftrag an den Arbeits-Thread der Vorschau und seine Antwort. */
export type RenderJob =
  | { kind: 'markdown'; text: string }
  | { kind: 'code'; text: string; language: string }

/** Ohne `html` ging es nicht. */
export interface RenderResult {
  html?: string
}
