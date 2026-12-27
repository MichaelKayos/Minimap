/**
 * Wer gerade verbunden ist, aus den Tokens je Session (agenten-zugriff/27): der Aufrufer für Anlagen der App in ihrem
 * Namen und die Zahl für die Rückfrage vor dem Abschalten.
 */
import { describe, expect, it } from 'vitest'
import { createSessionTokens, sessionVariables } from '@src/main/agent-api'
import { interactionRuns } from '@src/main/ipc/plugins/interactions/agent-runs'
import { AGENT_TOKEN_VARIABLE } from '@src/shared/agent-api/caller-tokens'
import type { RunProvider } from '@src/shared/agent-api/caller'
import { absolutePath as at } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'

const P = at('/projekt')
const A = sid('11111111-1111-4111-8111-111111111111')
const MINUTE = 60_000

function setup() {
  const state = { now: 0, on: true }
  const tokens = createSessionTokens(undefined, undefined, () => state.now)
  const issue = sessionVariables(tokens, () => P)
  const runs = interactionRuns({
    ...{ runs: tokens.runs, platform: 'posix' },
    enabled: () => state.on,
    now: () => state.now
  })
  /** Ein Lauf; `used`: Er fragte die Agenten-API. */
  function run({
    used = true,
    cwd = '/projekt',
    ...more
  }: { used?: boolean; cwd?: string; lasting?: boolean; provider?: RunProvider } = {}) {
    const issued = issue({ cwd, sessionId: A, provider: 'claude', ...more })!
    const ask = () => tokens.recognize(issued.variables[AGENT_TOKEN_VARIABLE]!)
    if (used) ask()
    return { ...issued, ask }
  }
  return { state, runs, run, issue }
}

describe('Aufrufer für Anlagen der App', () => {
  it('der Lauf der Session, der die Agenten-API schon fragte, mit seinem Arbeitsordner', () => {
    const { runs, run, state } = setup()
    expect(runs.boundCaller(P, A)).toBeUndefined()
    const { ask, end } = run({ used: false, cwd: '/projekt/teil' })
    expect(runs.boundCaller(P, A)).toBeUndefined()
    ask()
    const caller = { environmentId: P, workdir: '/projekt/teil', principal: 'claude', sessionId: A }
    expect(runs.boundCaller(P, A)).toEqual({
      caller: { ...caller, runId: expect.any(String) },
      root: '/projekt/teil'
    })
    expect(runs.boundCaller(at('/anders'), A)).toBeUndefined()
    expect(runs.boundCaller(P, sid('andere'))).toBeUndefined()
    state.on = false
    expect(runs.boundCaller(P, A)).toBeUndefined()
    state.on = true
    end()
    expect(runs.boundCaller(P, A)).toBeUndefined()
  })

  it('von mehreren Läufen derselben Session der jüngste', () => {
    const { runs, run } = setup()
    run({ lasting: true, cwd: '/projekt/alt' })
    run({ cwd: '/projekt/neu' })
    expect(runs.boundCaller(P, A)?.root).toBe('/projekt/neu')
  })
})

describe('Rückfrage vor dem Abschalten', () => {
  it('zählt laufende Turns in eingeschalteten Umgebungen, nicht Sessions im Terminal ohne Lauf', () => {
    const { runs, run, issue, state } = setup()
    issue({ cwd: '/projekt' })
    expect(runs.live()).toBe(0)
    run({ used: false })
    expect(runs.live()).toBe(1)
    state.on = false
    expect(runs.live()).toBe(0)
  })

  it('eine Session im Hintergrund zählt nur, solange ihr Server noch fragt', () => {
    const { runs, run, state } = setup()
    const { ask } = run({ used: false, lasting: true })
    expect(runs.live()).toBe(0)
    ask()
    expect(runs.live()).toBe(1)
    state.now = 60 * MINUTE
    expect(runs.live()).toBe(0)
  })
})
