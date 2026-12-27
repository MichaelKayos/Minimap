import type { NativeEvent } from '../../../shared/sessions/native-session'

type ReasoningEvent = Extract<NativeEvent, { kind: 'reasoning' }>
/** Ein Lauf, der so endet, hat seine Überlegung nicht abgeschlossen. */
const aborted = new Set<NativeEvent['kind']>(['interrupted', 'failed', 'connection-lost', 'closed'])
/** Eine Überlegung des Modells (native-agent-sessions/56): eingeklappt, mit Stand und Dauer. */
export type ReasoningRow = {
  id: string
  kind: 'reasoning'
  text: string
  /** Verschlüsselt: nur Wort und Dauer, kein Inhalt. */
  redacted: boolean
  state: 'running' | 'done' | 'interrupted'
  durationMs: number
}

/**
 * Fasst aufeinanderfolgende Überlegungen zu einer Zeile zusammen. Jedes andere Ereignis schließt sie; das Ende eines
 * Laufs ohne Abschluss zeigt sie als abgebrochen. Die Dauer reicht vom ersten bis zum letzten gemeldeten Zeitpunkt.
 */
export function createReasoningPlacement<Row>(rows: (Row | ReasoningRow)[]) {
  let open: { index: number; startedAt: number } | undefined
  function place(event: ReasoningEvent) {
    const previous = open && (rows[open.index] as ReasoningRow)
    if (!open || !previous) {
      open = { index: rows.length, startedAt: event.observedAt }
      rows.push({
        id: 'r' + event.sequence,
        kind: 'reasoning',
        text: event.text,
        redacted: !!event.redacted,
        state: 'running',
        durationMs: 0
      })
      return
    }
    rows[open.index] = {
      ...previous,
      text: previous.text + event.text,
      redacted: previous.redacted || !!event.redacted,
      durationMs: Math.max(0, event.observedAt - open.startedAt)
    }
  }
  function close(state: 'done' | 'interrupted' = 'done') {
    const row = open && (rows[open.index] as ReasoningRow | undefined)
    if (row) rows[open!.index] = { ...row, state }
    open = undefined
  }
  return {
    /** Nimmt eine Überlegung auf oder schließt die offene; `true`, wenn das Ereignis damit erledigt ist. */
    observe(event: NativeEvent) {
      if (event.kind === 'reasoning') {
        place(event)
        return true
      }
      close(aborted.has(event.kind) ? 'interrupted' : 'done')
      return event.kind === 'text-delta'
    },
    reset() {
      open = undefined
    }
  }
}
