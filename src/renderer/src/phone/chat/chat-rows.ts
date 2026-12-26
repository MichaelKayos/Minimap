/** Die Zeilen eines Verlaufs auf dem Handy: wann der Name dabeisteht und welche Antwort sich kopieren lässt. */
import type { HistoryEntry } from '../../../../shared/session'
import { groupHistory, type ReadingRow } from '../../sessions/reading'

type Message = Extract<ReadingRow, { kind: 'message' }>
type ChatRow =
  | Exclude<ReadingRow, Message>
  | (Message & {
      /** Die erste Antwort auf einen Auftrag; vor den weiteren stünde derselbe Name noch einmal. */
      leads: boolean
      /** Die letzte Antwort auf einen Auftrag, das Ergebnis. */
      closes: boolean
    })

/** `running`: Auf den letzten Auftrag kommt noch etwas. */
export function chatRows(entries: readonly HistoryEntry[], from: number | undefined, running: boolean): ChatRow[] {
  const rows = groupHistory(entries, from)
  let answered = false
  return rows.map((row, index) => {
    if (row.kind !== 'message') return row
    const own = row.entry.role === 'user'
    const leads = !own && !answered
    answered = !own
    const next = rows.slice(index + 1).find((later) => later.kind === 'message')
    const closes = !own && (next ? next.kind === 'message' && next.entry.role === 'user' : !running)
    return { ...row, leads, closes }
  })
}

/** Eine Laufzeit wie auf einer Uhr: `0:42`, `12:05`, `1:02:05`. */
export function runTime(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
  const shown = parts[0] ? parts : parts.slice(1)
  return shown.map((part, index) => (index ? String(part).padStart(2, '0') : String(part))).join(':')
}
