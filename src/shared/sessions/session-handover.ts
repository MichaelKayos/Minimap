/**
 * Was sich aus dem Verlauf einer Session, die man nur liest, in einen neuen Chat übernehmen lässt
 * (remote-control/07): letzte Nachricht, letzte Antwort und geänderte Dateien. Rein; der Dialog zeigt damit, was es
 * gibt, der Hauptprozess setzt daraus den Auftrag zusammen (`src/main/sessions/session-handover.ts`).
 */
import * as v from 'valibot'
import type { HistoryEntry } from '../session'

export const handoverParts = v.object({ ask: v.boolean(), latest: v.boolean(), files: v.boolean() })
/** Welche Teile der Nutzer gewählt hat. */
export type HandoverParts = v.InferOutput<typeof handoverParts>

/** Die Teile, die ein Verlauf hergibt; ein leerer Text und eine leere Liste heißen „gibt es nicht“. */
export interface HandoverMaterial {
  ask: string
  latest: string
  files: string[]
}

/** Werkzeuge, die eine Datei ändern; ihr `target` ist der Pfad. */
const WRITING_TOOLS: ReadonlySet<string> = new Set(['Edit', 'MultiEdit', 'NotebookEdit', 'Write'])

const lastText = (history: readonly HistoryEntry[], role: 'user' | 'assistant'): string => {
  const found = history.findLast((entry) => entry.kind === 'message' && entry.role === role && !!entry.text.trim())
  return found?.kind === 'message' ? found.text.trim() : ''
}

/** Liest die Teile aus dem Verlauf; jede Datei steht einmal da, in der Reihenfolge der ersten Änderung. */
export function handoverMaterial(history: readonly HistoryEntry[]): HandoverMaterial {
  const files = history.flatMap((entry) =>
    entry.kind === 'tool' && WRITING_TOOLS.has(entry.name) && entry.target ? [entry.target] : []
  )
  return { ask: lastText(history, 'user'), latest: lastText(history, 'assistant'), files: [...new Set(files)] }
}
