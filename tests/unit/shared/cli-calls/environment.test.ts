/** Die Schichten der Umgebung (cli-aufrufe/52): Die spätere gewinnt, unter Windows ohne Rücksicht auf die Schreibung. */
import { describe, expect, it } from 'vitest'
import { composeCall } from '@src/shared/cli-calls/compose'
import { launchEnvironment, layeredVariables } from '@src/shared/cli-calls/environment'

describe('layeredVariables', () => {
  it('unter Windows gilt der Wert der letzten Schicht unter dem Namen der ersten', () => {
    expect(layeredVariables(true, { Path: 'plattform', A: '1' }, { PATH: 'worktree' }, { path: 'nutzer' })).toEqual({
      Path: 'nutzer',
      A: '1'
    })
  })

  it('unter macOS und Linux sind verschiedene Schreibungen verschiedene Variablen', () => {
    expect(layeredVariables(false, { Path: 'a', B: '1' }, { PATH: 'b', B: '2' })).toEqual({
      Path: 'a',
      PATH: 'b',
      B: '2'
    })
  })
})

describe('launchEnvironment über einem zusammengesetzten Aufruf', () => {
  const env = [
    { name: 'Path', value: 'nutzer' },
    { name: 'ort', value: 'nutzer' },
    { name: 'DOPPELT', value: 'eins' },
    { name: 'Doppelt', value: 'zwei' },
    { name: 'DOPPELT', value: 'drei' }
  ]
  const plan = composeCall(
    'codex.terminal',
    { env },
    { values: {}, input: { kind: 'argument', value: 'x' }, worktree: { ORT: 'worktree' } }
  )
  const environment = (windows: boolean) =>
    'reason' in plan ? plan : launchEnvironment(plan, { PATH: 'plattform', HOME: '/h' }, windows)

  // Von zwei Schreibungen des Nutzers gilt der spätere Wert; welche als Name bleibt, ist unter Windows gleich.
  it('unter Windows verdeckt der Nutzer Worktree und Plattform auch in anderer Schreibung', () => {
    expect(environment(true)).toEqual({ PATH: 'nutzer', HOME: '/h', ORT: 'nutzer', Doppelt: 'drei' })
  })

  it('sonst bleiben alle Schreibungen', () => {
    expect(environment(false)).toEqual({
      PATH: 'plattform',
      HOME: '/h',
      ORT: 'worktree',
      Path: 'nutzer',
      ort: 'nutzer',
      Doppelt: 'zwei',
      DOPPELT: 'drei'
    })
  })
})
