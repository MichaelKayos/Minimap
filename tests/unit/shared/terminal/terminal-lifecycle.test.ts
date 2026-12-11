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
import { sid } from '@tests/fakes/session-id'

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
