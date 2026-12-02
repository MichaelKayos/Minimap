import type { HistoryEntry } from '../../shared/session'

/**
 * Welche Nachrichten der Leseansicht als Nächstes als Markdown darzustellen
 * sind: noch nicht dargestellte, die neueste zuerst (dort liest man meist),
 * höchstens `limit` auf einmal. `rendered` hält je Text das HTML oder `null`,
 * wenn das Darstellen scheiterte; solche Texte bleiben Klartext.
 */
export function textsToRender(
  history: HistoryEntry[],
  rendered: ReadonlyMap<string, string | null>,
  limit: number
): string[] {
  const texts = new Set<string>()
  for (let index = history.length - 1; index >= 0 && texts.size < limit; index--) {
    const entry = history[index]!
    if (entry.kind === 'message' && !rendered.has(entry.text)) texts.add(entry.text)
  }
  return [...texts]
}
