/**
 * Die Vorschau zum Teilen eines Quizversuchs (agent-driven-interactions/29; sicherheit.md: „Vor dem Teilen zeigt der
 * App-Rahmen die konkret übermittelten Felder und den Empfänger“): jedes Feld der Nutzlast, die der Hauptprozess
 * gebaut hat, unter seinem Namen und mit seinem Wert; eine geteilte Antwort zusätzlich mit ihrer Frage. Nichts wird
 * weggelassen oder umgerechnet, damit die Vorschau genau zeigt, was gesendet wird.
 */
import { isRecord } from '../../../shared/util/as-object'
import type { QuizFrame } from '../../../shared/interactions/quick/quiz'

export interface ShareField {
  name: string
  value: string
  /** Die Frage zu einer geteilten Antwort. */
  question?: string
}

const shown = (value: unknown): string => (typeof value === 'string' ? value : JSON.stringify(value))

/** Die Felder der Nutzlast in ihrer Reihenfolge; `answers` als ein Feld je Aufgabe. */
export function shareFieldsOf(payload: Readonly<Record<string, unknown>>, frame: QuizFrame | undefined): ShareField[] {
  return Object.entries(payload).flatMap(([name, value]): ShareField[] => {
    if (name !== 'answers' || !Array.isArray(value)) return [{ name, value: shown(value) }]
    return value.map((entry, index) => {
      const itemId = isRecord(entry) && typeof entry['itemId'] === 'string' ? entry['itemId'] : String(index)
      const question = frame?.tasks.find((task) => task.id === itemId)?.question
      return {
        name: `answers/${itemId}`,
        value: shown(isRecord(entry) ? entry['answer'] : entry),
        ...(question !== undefined && { question })
      }
    })
  })
}
