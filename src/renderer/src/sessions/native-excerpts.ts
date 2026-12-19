/**
 * Gesprächsauszüge für einen neuen Arbeitsstand (M15, Ticket 59; D07, D09, Clickdummy „Aus Chat
 * erstellen“). Angeboten werden nur Nachrichten mit Text; übernommen wird nur, was der Nutzer
 * ausdrücklich wählt, in der Reihenfolge des Gesprächs. Der Quellverlauf bleibt, wie er ist.
 */
import type { NativeRow } from './native-timeline'

interface Excerpt {
  id: string
  kind: 'user' | 'assistant'
  text: string
}

/** Die wählbaren Nachrichten; eine gestreamte Antwort liest ihren Text aus `texts`. */
export function excerptsOf(rows: readonly NativeRow[], texts: ReadonlyMap<string, string>): Excerpt[] {
  return rows.flatMap((row) => {
    if (row.kind !== 'user' && row.kind !== 'assistant') return []
    const text = (row.text ?? texts.get(row.id) ?? '').trim()
    return text ? [{ id: row.id, kind: row.kind, text }] : []
  })
}

/** Der bearbeitbare Entwurf aus den gewählten Auszügen; ohne Auswahl leer. */
export function excerptDraft(excerpts: readonly Excerpt[], chosen: readonly string[]): string {
  const wanted = new Set(chosen)
  return excerpts
    .filter((item) => wanted.has(item.id))
    .map((item) => item.text)
    .join('\n\n')
}
