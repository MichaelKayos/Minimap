/**
 * Verweise auf dem Draht (cli-aufrufe/19, aus 21): Codex und Ollama schicken je Verweis das Objekt der Oberfläche
 * (`NativeStart.references`) als JSON, mit seinem Inhalt (`NativeStart.contents`) als `text`. `PromptInput` kennt die
 * Felder der Oberfläche (Art, Zeile, Seite …) nicht, darum kommen diese Verweise neben der Eingabe in den Kodierer.
 */

/** Ein Verweis der Oberfläche, mit seinem Inhalt als `text`, wenn es einen gibt. */
export type WireReference = Readonly<{ kind: string; name?: string } & Record<string, unknown>>

interface Content {
  readonly index: number
  readonly text: string
}

/** Die Verweise in ihrer Folge, je mit dem Inhalt an ihrer Stelle; ein Verweis ohne Inhalt bleibt, wie er ist. */
export function wireReferences(
  references: readonly WireReference[],
  contents: readonly Content[] | undefined
): WireReference[] {
  const texts = new Map(contents?.map((item) => [item.index, item.text]))
  return references.map((ref, index) => {
    const text = texts.get(index)
    return text === undefined ? ref : { ...ref, text }
  })
}

/** Ob ein Verweis ohne den Inhalt kommt, den er braucht; Zitat und Prüfzeile tragen ihn selbst, ein Skill braucht keinen. */
export function lacksContent(references: readonly WireReference[], contents: readonly Content[] | undefined): boolean {
  const known = new Set(contents?.map((item) => item.index))
  return references.some(
    (ref, index) => ref.kind !== 'quote' && ref.kind !== 'review-line' && ref.kind !== 'skill' && !known.has(index)
  )
}
