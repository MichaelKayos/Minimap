import { expect, it } from 'vitest'
import type { NativeEvent } from '@src/shared/sessions/native-session'
import { advanceQueue, newDraft } from '@src/renderer/src/sessions/native-queue'

// Eine Verdichtung mitten im Lauf hält die Warteschlange nicht an (Ticket 71): Der nächste Auftrag
// folgt demselben Abschluss wie ohne sie.

const base = { sessionId: 's', runId: 'r' }
const events = (compacted: boolean) =>
  [
    { ...base, sequence: 2, kind: 'text-delta', text: 'Hallo' },
    ...(compacted ? [{ ...base, sequence: 3, kind: 'compacted', outcome: 'completed' }] : []),
    { ...base, sequence: 4, kind: 'context-usage', usage: null },
    { ...base, sequence: 5, kind: 'completed' }
  ] as NativeEvent[]

it.each([false, true])('folgt dem Abschluss mit Verdichtung %s', (compacted) => {
  const draft = newDraft()
  draft.queue.waiting = 'r' as never
  const after = events(compacted).map((event) => advanceQueue(draft.queue, event))
  expect(after.at(-1)).toEqual({ runId: 'r', sequence: 5 })
})
