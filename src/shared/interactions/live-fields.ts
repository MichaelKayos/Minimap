/**
 * Live-Übertragung einzelner Felder (agent-driven-interactions/18, Q25, sicherheit.md „Live-Modus“, vertrag.md „SDK im
 * Gast“): Ohne Freigabe bleibt jede Eingabe lokal. Der Nutzer gibt im Rahmen einzelne Felder einer offenen Entscheidung
 * frei; nur deren Werte aus dem lokalen Entwurf liest der Agent über get_state (`live`). Widerruf und neue Fassung
 * beenden die Freigabe.
 *
 * Freigebbar sind nur Felder des Entwurfs: die Auswahl einer Frage (Custom-Seite, choice) und die Blätter eines
 * Compose-Baums. Ein Quiz, ein Bericht, eine Fragerunde und jede Informationsseite haben keine: Versuche, Antworten,
 * Hinweise und Kommentare bleiben immer lokal (Ticket 29).
 */
import type { FrameItem, LocalDraft } from './frame'
import { leavesOf, type ComposeValue } from './quick/compose-tree'

/** Was die Freigabe eines Felds braucht: Zweck, Zustand und die Felder der Frage im Rahmen. */
type LiveSource = Pick<FrameItem, 'state' | 'purpose' | 'question' | 'compose' | 'grilling' | 'quiz' | 'report'>

/** Die Felder, die der Nutzer freigeben kann; leer, wenn es keine gibt. */
export function liveFieldsOf(item: LiveSource): string[] {
  if (item.state !== 'pending' || item.purpose !== undefined) return []
  if (item.grilling || item.quiz || item.report) return []
  if (item.compose) return leavesOf(item.compose).map((leaf) => leaf.id)
  return item.question.options.length > 0 ? [item.question.id] : []
}

/** Was get_state unter `live` zeigt: die Fassung und nur die Werte der freigegebenen Felder, die gesetzt sind. */
export interface LiveState {
  version: number
  fields: Record<string, ComposeValue>
}

/**
 * Die Werte der freigegebenen Felder aus dem lokalen Entwurf der Fassung; ein Feld ohne Wert fehlt. Ein Entwurf einer
 * anderen Fassung gibt nichts frei.
 */
export function liveValuesOf(
  released: readonly string[],
  draft: LocalDraft | undefined,
  questionId: string,
  version: number
): LiveState {
  const fields: Record<string, ComposeValue> = {}
  if (draft?.version !== version) return { version, fields }
  for (const field of released) {
    const value = draft.values?.[field] ?? (field === questionId ? draft.optionId : undefined)
    if (value !== undefined) fields[field] = value
  }
  return { version, fields }
}
