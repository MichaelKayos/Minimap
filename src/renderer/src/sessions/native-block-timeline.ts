import type { NativeBlock } from '../../../shared/sessions/native-blocks'
import type { NativeEvent } from '../../../shared/sessions/native-session'

type BlockEvent = Extract<NativeEvent, { kind: 'block' }>
export type BlockRow = { id: string; kind: 'block'; sessionId: string; runId: string; block: NativeBlock }
type Run = { sessionId: string; runId: string }

/**
 * Ordnet Inhaltsblöcke ihrer stabilen Position zu (chatverlauf.md, Rendervertrag). Nur Blöcke des laufenden
 * Auftrags zählen: Duplikate und ältere Fassungen ändern nichts, Nachzügler nach dem Ende oder aus einem
 * anderen Lauf fallen weg.
 */
export function createBlockPlacement<Row>(rows: (Row | BlockRow)[]) {
  const positions = new Map<string, number>()
  let run: Run | undefined
  function place(event: BlockEvent) {
    if (run?.sessionId !== event.sessionId || run.runId !== event.runId) return
    const index = positions.get(event.block.blockId) ?? rows.length
    const previous = rows[index] as BlockRow | undefined
    if (previous && previous.block.version >= event.block.version) return
    positions.set(event.block.blockId, index)
    rows[index] = { id: previous?.id ?? 'b' + event.sequence, kind: 'block', ...run, block: event.block }
  }
  /** Was beim Ende noch überträgt, bleibt mit seinem letzten Inhalt stehen. */
  function stop(interrupted: boolean) {
    for (const index of positions.values()) {
      const row = rows[index] as BlockRow
      if (row.block.status !== 'streaming') continue
      rows[index] = { ...row, block: { ...row.block, status: interrupted ? 'interrupted' : 'incomplete' } }
    }
    positions.clear()
    run = undefined
  }
  return {
    place,
    stop,
    start(event: Extract<NativeEvent, { kind: 'started' }>) {
      positions.clear()
      run = { sessionId: event.sessionId, runId: event.runId }
    },
    reset() {
      positions.clear()
      run = undefined
    }
  }
}
