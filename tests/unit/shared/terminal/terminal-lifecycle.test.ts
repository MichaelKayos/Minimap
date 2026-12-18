import { beginEnding, stepEnding } from '@src/shared/terminal/terminal-ending'
import { describe, expect, it } from 'vitest'
import table from '@fixtures/terminal-lifecycle/cases.json'
import {
  endingOf,
  next,
  noTerminals,
  type Lifecycle,
  type LifecycleEvent
} from '@src/shared/terminal/terminal-lifecycle'
import { aid, sid } from '@tests/fakes/session-id'
import { wid } from '@tests/fakes/connection'

/**
 * Die Invariante der Tabelle: je Session höchstens eine PTY, angehängt oder endend.
 * Ein Terminal, das nach `/clear` zur neuen ID zog, zählt für beide IDs (terminal/28).
 */
function processesPerSession(state: Lifecycle): Record<string, number> {
  const sessions = new Set([
    ...Object.keys(state.attached).map(sid),
    ...Object.values(state.ending).flatMap(({ sessionId, successors }) => [sessionId, ...(successors ?? [])])
  ])
  return Object.fromEntries(
    [...sessions].map((sessionId) => [
      sessionId,
      (sessionId in state.attached ? 1 : 0) + endingOf(state, sessionId).length
    ])
  )
}

describe('Lebenszyklus der Terminals (fixtures/terminal-lifecycle)', () => {
  it.each(table.cases)('$note', ({ steps, left }) => {
    let state = noTerminals
    steps.forEach(({ event, effects }, index) => {
      const step = next(state, event as LifecycleEvent)
      expect(step.effects, `Schritt ${index + 1}: ${event.type}`).toEqual(effects)
      state = step.state
      for (const count of Object.values(processesPerSession(state))) {
        expect(count, `${table.invariant} (Schritt ${index + 1})`).toBeLessThanOrEqual(1)
      }
    })
    // Was danach noch bekannt ist, wo der Fall es nennt: kein Eintrag bleibt zurück.
    if (left) {
      const known = {
        attached: Object.keys(state.attached),
        ending: Object.keys(state.ending),
        ...('starts' in left && { starts: Object.keys(state.starts) }),
        ...('shells' in left && { shells: Object.keys(state.shells) })
      }
      expect(known).toEqual(left)
    }
  })
})

describe('Beenden: bitten, nach 3 s hart beenden (auch fürs Start-Terminal)', () => {
  it('bittet mit der Art des Aufrufers und setzt die Frist erst ab dem Start', () => {
    const begun = beginEnding('terminate', false)
    expect(begun.effects).toEqual([{ kind: 'kill', mode: 'terminate' }])
    const started = stepEnding(begun.ending, { type: 'started' })
    expect(started.effects).toEqual([{ kind: 'set-timer', timer: 'force', ms: 3_000 }])
    expect(stepEnding(started.ending, { type: 'timeout', timer: 'force' }).effects.at(-1)).toEqual({
      kind: 'kill',
      mode: 'force'
    })
  })

  it('ist es vorbei, ändert kein Ereignis mehr etwas', () => {
    const over = stepEnding(beginEnding('hangup', true).ending, { type: 'exit' }).ending
    expect(over.stage).toBe('over')
    for (const event of [{ type: 'started' }, { type: 'exit' }, { type: 'timeout', timer: 'force' }] as const) {
      expect(stepEnding(over, event)).toEqual({ ending: over, effects: [] })
    }
  })
})

it('eine fehlende kurze ID verknüpft keine fremde Session (terminal/70)', () => {
  const sessionId = sid('alt')
  // Ältere Ereignisdaten trugen die kurze ID noch nicht.
  const opened = next(noTerminals, {
    type: 'attach',
    sessionId,
    owner: wid(1),
    size: { cols: 80, rows: 24 }
  } as LifecycleEvent).state
  const ending = next(opened, { type: 'detach', sessionId, owner: wid(1) }).state
  expect(endingOf(ending, sessionId)).toEqual([1])
  expect(endingOf(ending, sid('fremd'))).toEqual([])
})

it('die kurze ID eines ungeklärten Schreibers bleibt bis zum passenden Exit belegt (terminal/70)', () => {
  let state = noTerminals
  function apply(event: LifecycleEvent) {
    const step = next(state, event)
    state = step.state
    return step.effects
  }
  const short = aid('dieselbe')
  const a = sid('a')
  const b = sid('b')
  const size = { cols: 80, rows: 24 }
  const open = (sessionId: typeof a, attachId = short) =>
    apply({ type: 'attach', sessionId, attachId, owner: wid(1), size })
  const ended = { kind: 'exited', code: 0, beforeOutput: false, killed: true } as const
  const refused = [{ kind: 'refused', reason: 'ending' }]
  const spawn = { kind: 'spawn' }

  expect(open(a)).toContainEqual(expect.objectContaining(spawn))
  expect(open(b)).toEqual([{ kind: 'refused', reason: 'elsewhere' }])
  apply({ type: 'started', pty: 1 })
  apply({ type: 'detach', sessionId: a, owner: wid(1) })
  apply({ type: 'timeout', pty: 1, timer: 'force' })
  apply({ type: 'timeout', pty: 1, timer: 'give-up' })
  expect(open(b)).toEqual(refused)
  apply({ type: 'timeout', pty: 1, timer: 'lost' })
  apply({ type: 'exit', pty: 1, exit: { kind: 'host-lost' } })
  apply({ type: 'exit', pty: 99, exit: ended, processEnded: true })
  expect(open(b)).toEqual(refused)

  expect(open(sid('unabhängig'), aid('anders'))).toContainEqual(expect.objectContaining(spawn))
  apply({ type: 'exit', pty: 1, exit: ended, processEnded: true })
  expect(open(b)).toContainEqual(expect.objectContaining(spawn))
  expect(apply({ type: 'exit', pty: 1, exit: ended, processEnded: true })).toEqual([])
  expect(open(a)).toEqual([{ kind: 'refused', reason: 'elsewhere' }])
})
