import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import {
  compactionBlock,
  compactionLog,
  compactionSupport,
  noteCompaction,
  refuseCompaction,
  requestCompaction,
  settleUnclear,
  restoredCompactions,
  COMPACTION_LOG_LIMIT,
  type CompactionLog
} from '@src/shared/sessions/native-compaction'
import type { NativeCapabilities } from '@src/shared/sessions/native-provider'
import { applyNativeEvent, nativeEvent, nativeSnapshot, type NativeSnapshot } from '@src/shared/sessions/native-session'

const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
const initial = v.parse(nativeSnapshot, {
  sessionId,
  providerId: 'fake',
  accountId: 'local',
  threadId: 'thread',
  sequence: 0,
  lastRun: null,
  phase: 'free'
})
const config = { cwd: '/repo', model: 'm', effort: null, profile: 'read-only' }
const usage = (used: number) => ({ used, limit: 1000, origin: 'reported' })

/** Spielt Ereignisse ab und führt dabei das Protokoll wie die Session. */
function play(events: object[], start: { state?: NativeSnapshot; log?: CompactionLog } = {}) {
  let state = start.state ?? initial
  let log: CompactionLog = start.log ?? []
  const done: unknown[] = []
  for (const fields of events) {
    const event = v.parse(nativeEvent, { sessionId, sequence: state.sequence + 1, ...fields })
    const next = applyNativeEvent(state, event)
    if ('reason' in next) throw new Error(next.reason)
    const step = noteCompaction(log, event, state, next, 100 + state.sequence)
    log = step.log
    if (step.done) done.push(step.done)
    state = next
  }
  return { state, log, done }
}

const capabilities = (features: NativeCapabilities['features']): NativeCapabilities => ({
  version: '1',
  models: [],
  profiles: ['read-only'],
  features
})
const proven = capabilities({ 'compaction-request': 'confirmed', 'compaction-completion': 'confirmed' })

describe('Native Verdichtung: Beobachtung, Auftrag und Abschluss', () => {
  it('liest fehlende Fähigkeiten als nicht unterstützt und verlangt Auslösung und Abschluss nachgewiesen', () => {
    expect(compactionSupport(undefined)).toEqual({
      observe: 'unsupported',
      request: 'unsupported',
      completion: 'unsupported'
    })
    const gate = (caps: NativeCapabilities | undefined) =>
      compactionBlock({ snapshot: initial, capabilities: caps, observing: false, log: [] })
    expect(gate(undefined)).toBe('unsupported')
    expect(gate(capabilities({ 'compaction-observe': 'confirmed' }))).toBe('unsupported')
    expect(gate(capabilities({ 'compaction-request': 'confirmed', 'compaction-completion': 'unconfirmed' }))).toBe(
      'unsupported'
    )
    expect(gate(proven)).toBeUndefined()
  })

  it('sperrt den Auftrag bei Beobachterrolle, laufender Arbeit, offener Entscheidung und Ende', () => {
    const block = (snapshot: NativeSnapshot, observing = false, log: CompactionLog = []) =>
      compactionBlock({ snapshot, capabilities: proven, observing, log })
    const running = play([{ kind: 'started', runId: 'r', config }]).state
    const deciding = play(
      [{ kind: 'requested', runId: 'r', request: { requestId: 'q', actionId: 'a', kind: 'question', subject: 'Ja?' } }],
      { state: running }
    ).state
    const ended = play([{ kind: 'closed' }]).state
    expect(block(initial, true)).toBe('observer')
    expect(block(running)).toBe('running')
    expect(block(deciding)).toBe('decision')
    expect(block(ended)).toBe('ended')
    expect(block(initial, false, requestCompaction([], 'c1', undefined, 1))).toBe('pending')
  })

  it('ordnet eine Abschlussmeldung nur über die Auftrags-ID zu; ohne sie ist es eine Beobachtung', () => {
    const measured = play([
      { kind: 'started', runId: 'r', config },
      { kind: 'context-usage', runId: 'r', usage: usage(800) },
      { kind: 'completed', runId: 'r' }
    ])
    const log = requestCompaction([], 'c1', measured.state.contextUsage, 50)
    const result = play(
      [
        { kind: 'compacted', outcome: 'completed' },
        { kind: 'compacted', requestId: 'c1', outcome: 'completed' }
      ],
      { state: measured.state, log }
    )
    expect(result.log.map(({ id, trigger, state }) => ({ id, trigger, state }))).toEqual([
      { id: 'c1', trigger: 'requested', state: 'completed' },
      { id: 'observed-4', trigger: 'provider', state: 'completed' }
    ])
    // Das Protokoll ist nach Zeit des Eintrags geordnet: Der Auftrag kam zuerst.
    expect(result.done).toEqual([
      { kind: 'compaction', sessionId, compactionId: 'observed-4', trigger: 'provider' },
      { kind: 'compaction', sessionId, compactionId: 'c1', trigger: 'requested' }
    ])
    expect(result.log[0]?.before).toMatchObject({ used: 800 })
  })

  it('wertet doppelte Abschlussmeldungen einmal und erkennt die Wiederholung derselben Beobachtung', () => {
    const log = requestCompaction([], 'c1', undefined, 1)
    const twice = play(
      [
        { kind: 'compacted', requestId: 'c1', outcome: 'completed' },
        { kind: 'compacted', requestId: 'c1', outcome: 'completed' },
        { kind: 'compacted', outcome: 'completed' }
      ],
      { log }
    )
    expect(twice.log).toHaveLength(1)
    expect(twice.done).toHaveLength(1)
    // Zwei Signale eines Laufs ohne Messung dazwischen (Codex: Item und Thread-Meldung) sind eine Verdichtung.
    const observed = play([
      { kind: 'started', runId: 'r', config },
      { kind: 'compacted', runId: 'r', outcome: 'completed' },
      { kind: 'compacted', runId: 'r', outcome: 'completed' },
      { kind: 'context-usage', runId: 'r', usage: usage(120) },
      { kind: 'compacted', runId: 'r', outcome: 'completed' }
    ])
    expect(observed.log.map((item) => item.id)).toEqual(['observed-2', 'observed-5'])
    expect(observed.done).toHaveLength(2)
  })

  it('hält Vorher- und Nachherwerte fest; eine fehlende Folgemessung bleibt unbekannt, keine Null', () => {
    const result = play([
      { kind: 'started', runId: 'r', config },
      { kind: 'context-usage', runId: 'r', usage: usage(900) },
      { kind: 'compacted', runId: 'r', outcome: 'completed' },
      { kind: 'context-usage', runId: 'r', usage: null },
      { kind: 'context-usage', runId: 'r', usage: usage(150) },
      { kind: 'context-usage', runId: 'r', usage: usage(170) },
      { kind: 'compacted', runId: 'r', outcome: 'completed' },
      { kind: 'completed', runId: 'r' }
    ])
    expect(result.state.contextUsage).toBeUndefined()
    const [first, second] = result.log
    expect(first).toMatchObject({ before: { used: 900, model: 'm' }, after: { used: 150, model: 'm' } })
    expect(second).toMatchObject({ before: { used: 170 } })
    expect(second?.after).toBeUndefined()
  })

  it('wiederholt nach Abbruch, Verbindungsabbruch oder Neustart nichts und macht den Ausgang unklar', () => {
    const interrupted = play([{ kind: 'compacted', requestId: 'c1', outcome: 'interrupted' }], {
      log: requestCompaction([], 'c1', undefined, 1)
    })
    expect(interrupted.log[0]?.state).toBe('interrupted')
    expect(interrupted.done).toEqual([])

    const lost = play([{ kind: 'connection-lost' }], { log: requestCompaction([], 'c1', undefined, 1) })
    expect(lost.log[0]).toMatchObject({ state: 'uncertain', settled: 100 })

    const restored = restoredCompactions(requestCompaction([], 'c1', undefined, 1), 7)
    expect(restored?.[0]).toMatchObject({ state: 'uncertain', settled: 7 })
    expect(restoredCompactions(undefined, 7)).toBeUndefined()
    // Eine späte Meldung mit fremder Kennung ist nur eine Beobachtung.
    const late = play([{ kind: 'compacted', requestId: 'c2', outcome: 'completed' }], { log: restored ?? [] })
    expect(late.log.map(({ trigger, state }) => [trigger, state])).toEqual([
      ['requested', 'uncertain'],
      ['provider', 'completed']
    ])
    expect(late.done).toEqual([{ kind: 'compaction', sessionId, compactionId: 'observed-1', trigger: 'provider' }])
  })

  it.each(['completed', 'failed', 'interrupted'])('ordnet den späten Beleg genau einmal zu (%s)', (outcome) => {
    const log = refuseCompaction(requestCompaction([], 'c1', undefined, 1), 'c1', 'unclear', 2)
    const event = { kind: 'compacted', requestId: 'c1', outcome }
    const result = play([event], { log })
    expect(result.log).toEqual([{ id: 'c1', trigger: 'requested', state: outcome, at: 1, settled: 100 }])
    expect(
      compactionBlock({ snapshot: result.state, capabilities: proven, observing: false, log: result.log })
    ).toBeUndefined()
    if (outcome === 'completed') {
      expect(result.done).toEqual([{ kind: 'compaction', sessionId, compactionId: 'c1', trigger: 'requested' }])
      expect(play([event], result).done).toEqual([])
    } else expect(result.done).toEqual([])
  })

  it('sperrt nach unklarem Ausgang, auch nach einem späteren Lauf, bis der Nutzer entscheidet (S-53)', () => {
    const unclear = refuseCompaction(requestCompaction([], 'c1', undefined, 1), 'c1', 'unclear', 2)
    const gate = (log: CompactionLog, snapshot = initial) =>
      compactionBlock({ snapshot, capabilities: proven, observing: false, log })
    expect(gate(unclear)).toBe('unclear')
    const after = play(
      [
        { kind: 'started', runId: 'r', config },
        { kind: 'completed', runId: 'r' }
      ],
      { log: unclear }
    )
    // Keine automatische Freigabe: Nur die Entscheidung des Nutzers löst die Sperre.
    expect(gate(after.log, after.state)).toBe('unclear')
    const decided = settleUnclear(after.log)
    expect(decided[0]).toMatchObject({ state: 'uncertain', cleared: true })
    expect(gate(decided, after.state)).toBeUndefined()
    expect(settleUnclear(decided)).toBe(decided)
    expect(refuseCompaction(requestCompaction([], 'c2', undefined, 1), 'c2', 'unsupported', 2)[0]?.state).toBe(
      'refused'
    )
  })

  it('macht einen offenen Auftrag bei einem neuen Lauf unklar, statt ihn später zuzuordnen', () => {
    const result = play([{ kind: 'started', runId: 'r', config }], { log: requestCompaction([], 'c1', undefined, 1) })
    expect(result.log[0]?.state).toBe('uncertain')
  })

  it('begrenzt das Protokoll und liest es mit seinem Schema', () => {
    let log: CompactionLog = []
    for (let index = 0; index < COMPACTION_LOG_LIMIT + 5; index++)
      log = refuseCompaction(requestCompaction(log, `c${index}`, undefined, index), `c${index}`, 'failed', index)
    expect(log).toHaveLength(COMPACTION_LOG_LIMIT)
    expect(log[0]?.id).toBe('c5')
    expect(v.is(compactionLog, log)).toBe(true)
  })

  it('startet bei hohen Messwerten keinen Auftrag: Schwellen ändern das Protokoll nicht', () => {
    const result = play([
      { kind: 'started', runId: 'r', config },
      { kind: 'context-usage', runId: 'r', usage: usage(990) },
      { kind: 'completed', runId: 'r' }
    ])
    expect(result.log).toEqual([])
    expect(result.done).toEqual([])
  })
})

it('behält den ungeklärten Auftrag auch bei vollem Protokoll bis zur Entscheidung', () => {
  const request = requestCompaction([], 'mine', undefined, 1)
  const log = refuseCompaction(request, 'mine', 'unclear', 2)
  const events = Array.from({ length: COMPACTION_LOG_LIMIT + 1 }, () => ({ kind: 'compacted', outcome: 'interrupted' }))
  const after = play(events, { log })
  expect(after.log).toHaveLength(COMPACTION_LOG_LIMIT)
  expect(after.log[0]?.id).toBe('mine')
  const gate = (entries: CompactionLog) =>
    compactionBlock({ snapshot: after.state, capabilities: proven, observing: false, log: entries })
  expect(gate(after.log)).toBe('unclear')
  expect(gate(settleUnclear(after.log))).toBeUndefined()
})
