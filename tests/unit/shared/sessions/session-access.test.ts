import { describe, expect, it } from 'vitest'
import table from '@fixtures/session-access/cases.json'
import { attachIdFrom } from '@src/shared/claude/claude-cli'
import {
  nextAccess,
  noAccess,
  type AccessEffect,
  type AccessEvent,
  type SessionAccess
} from '@src/shared/sessions/session-access'
import { isChanging, writersOf } from '@src/shared/sessions/session-access-queries'
import { wid } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
import type { SessionId } from '@src/shared/brands'

/** Das Ende eines `attach`, das die App beendete. */
const STOPPED = { kind: 'exited', code: 0, beforeOutput: false, killed: true } as const

/** Jede Session, die irgendwo vorkommt: angehängt, endend (auch unter neuer ID) oder fortgesetzt. */
function sessionsIn(state: SessionAccess): SessionId[] {
  const ending = Object.values(state.terminals.ending).flatMap(({ sessionId, successors }) => [
    sessionId,
    ...(successors ?? [])
  ])
  const attached = Object.keys(state.terminals.attached).map(sid)
  return [...new Set([...attached, ...ending, ...Object.keys(state.resuming).map(sid)])]
}

/** Spielt den Fall durch und prüft die Wirkungen; das Ergebnis nennt die Schritte, nach denen die Invariante nicht hält. */
function play(steps: (typeof table.cases)[number]['steps']): string[] {
  let state = noAccess
  const broken: string[] = []
  steps.forEach(({ event, effects }, index) => {
    const step = nextAccess(state, event as AccessEvent)
    expect(step.effects, `Schritt ${index + 1}: ${event.type}`).toEqual(effects)
    state = step.state
    for (const sessionId of sessionsIn(state)) {
      if (writersOf(state, sessionId) > 1) broken.push(`Schritt ${index + 1}: ${sessionId}`)
    }
  })
  return broken
}

const [gaps, cases] = [
  table.cases.filter((entry) => 'knownGap' in entry),
  table.cases.filter((entry) => !('knownGap' in entry))
]

describe('Zugang zu einer Session (fixtures/session-access)', () => {
  it.each(cases)('$note', ({ steps }) => {
    expect(play(steps), table.invariant).toEqual([])
  })

  // Nicht verdecken: Die Lücke ist sichtbar, bis ihr Ticket sie schließt.
  it.each(gaps)('$note (bekannte Lücke)', ({ steps }) => {
    expect(play(steps), table.knownGaps).not.toEqual([])
  })
})

describe('Beenden während der letzten Prüfung (sessions/61)', () => {
  it('gibt eine ältere Prüfung während des Beendens nicht frei', () => {
    const sessionId = sid('beenden')
    const attachId = attachIdFrom('kurz')!
    const events: AccessEvent[] = [
      { type: 'attach-begin', attempt: 1, sessionId, owner: wid(1) },
      { type: 'looked-up', attempt: 1, generation: 1, attachId },
      { type: 'stop-begin', sessionId }
    ]
    const current = events.reduce((state, event) => nextAccess(state, event).state, noAccess)
    expect(nextAccess(current, { type: 'checked', attempt: 1, generation: 1 }).effects).toEqual([])
  })
})

describe('Abfragen', () => {
  it('nennt eine Session im Wandel, solange sie fortgesetzt oder beendet wird', () => {
    const resuming = nextAccess(noAccess, { type: 'resume-begin', resume: 1, sessionId: sid('s'), owner: wid(1) }).state
    expect(isChanging(resuming, sid('s'))).toBe(true)
    const stopping = nextAccess(noAccess, { type: 'stop-begin', sessionId: sid('s') }).state
    expect(isChanging(stopping, sid('s'))).toBe(true)
    expect(isChanging(nextAccess(stopping, { type: 'stop-done', sessionId: sid('s') }).state, sid('s'))).toBe(false)
  })

  it('übergeht Antworten für ein unbekanntes Anhängen', () => {
    for (const event of [
      { type: 'looked-up', attempt: 9, generation: 1 },
      { type: 'checked', attempt: 9, generation: 1 },
      { type: 'attach-end', attempt: 9 },
      { type: 'resume-done', resume: 9, sessionId: sid('s'), keep: true }
    ] as const) {
      expect(nextAccess(noAccess, event)).toEqual({ state: noAccess, effects: [] })
    }
  })
})

describe('nach /clear: Die Reihenfolge von terminal.detach und terminal.attach spielt keine Rolle (terminal/32)', () => {
  const size = { cols: 80, rows: 24 }
  const terminal = (event: Extract<AccessEvent, { type: 'terminal' }>['event']): AccessEvent => ({
    type: 'terminal',
    event
  })
  /** Der Wechsel aus dem Hauptprozess, dann das Anhängen der neuen ID (`terminal.attach`) bis zur Prüfung. */
  const rest: AccessEvent[] = [
    terminal({ type: 'cleared', sessionId: sid('alt'), movedTo: sid('neu') }),
    { type: 'attach-begin', attempt: 1, sessionId: sid('neu'), owner: wid(1), environment: '/u' },
    { type: 'looked-up', attempt: 1, generation: 1, attachId: attachIdFrom('k')! },
    { type: 'checked', attempt: 1, generation: 1 }
  ]
  /** Die Kachel der alten ID baut ab (`terminal.detach`). */
  const detach = terminal({ type: 'detach', sessionId: sid('alt'), owner: wid(1), movedTo: sid('neu') })

  /** Was der Hauptprozess auf `ready` sofort tut: die PTY der neuen ID starten. */
  const onReady = (effect: AccessEffect): AccessEvent[] =>
    effect.kind === 'ready'
      ? [
          { type: 'attach-admit', attempt: 1, generation: effect.generation, attachId: attachIdFrom('k')!, size },
          { type: 'attach-end', attempt: 1 }
        ]
      : []
  /** Ein gebetener Prozess endet erst nach allem anderen. */
  const onKill = (effect: AccessEffect): AccessEvent[] =>
    effect.kind === 'kill' ? [terminal({ type: 'exit', pty: effect.pty, exit: STOPPED, processEnded: true })] : []

  /** Spielt die Ereignisse wie der Hauptprozess und sammelt alle Wirkungen in ihrer Reihenfolge. */
  function run(events: AccessEvent[]): { state: SessionAccess; effects: AccessEffect[] } {
    let state = noAccess
    const queue = [...events]
    const later: AccessEvent[] = []
    const effects: AccessEffect[] = []
    while (queue.length || later.length) {
      const step = nextAccess(state, queue.shift() ?? later.shift()!)
      state = step.state
      effects.push(...step.effects)
      queue.unshift(...step.effects.flatMap(onReady))
      later.push(...step.effects.flatMap(onKill))
    }
    return { state, effects }
  }

  /** Wie viele `claude attach` höchstens zugleich liefen: vom Start (`spawn`) bis zum Ende (`settled`). */
  function mostAtOnce(effects: AccessEffect[]): number {
    const change: Partial<Record<AccessEffect['kind'], number>> = { spawn: 1, settled: -1 }
    let live = 0
    return Math.max(...effects.map((effect) => (live += change[effect.kind] ?? 0)))
  }

  it.each(rest.map((_, at) => at).concat(rest.length))('die Kachel meldet sich nach %i weiteren Ereignissen', (at) => {
    const opened = [
      terminal({ type: 'attach', sessionId: sid('alt'), attachId: attachIdFrom('k')!, owner: wid(1), size }),
      terminal({ type: 'started', pty: 1 })
    ]
    const { state, effects } = run([...opened, ...rest.slice(0, at), detach, ...rest.slice(at)])
    expect(mostAtOnce(effects)).toBe(1)
    expect(effects.flatMap((effect) => (effect.kind === 'spawn' ? [effect.sessionId] : []))).toEqual(['alt', 'neu'])
    expect(Object.keys(state.terminals.attached)).toEqual(['neu'])
    expect(state.terminals.ending).toEqual({})
  })
})
