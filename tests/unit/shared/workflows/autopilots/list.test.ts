/** Die Autopiloten eines Projekts aus Bibliothek, Aktivierungen und Läufen (workflows/76). */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import type { MonitoredRun } from '@src/shared/contract/workflow-runs'
import { isOn, listAutopilots } from '@src/shared/workflows/autopilots/list'
import { pullOriginSchema } from '@src/shared/workflows/pull-origin'
import { active, entry, moved, pending, run } from '@tests/support/autopilot-runs'

describe('Autopiloten der Umgebung', () => {
  it('nimmt jeden Workflow, dessen neueste Fassung nicht von Hand startet, außer archivierten', () => {
    const items = [
      entry('b', 'v1'),
      entry('a', 'v1', { kind: 'manual' }),
      entry('a', 'v10', { kind: 'git' }),
      entry('von-hand', 'v2', { kind: 'manual' }),
      entry('von-hand', 'v1'),
      entry('nur-entwurf'),
      entry('archiviert', 'v1'),
      entry('archiviert', undefined, moved, true)
    ]
    const rows = listAutopilots(items, [], [])
    expect(rows.map(({ id, entry: { version }, state }) => [id, version, state])).toEqual([
      ['a', 'v10', 'off'],
      ['b', 'v1', 'off']
    ])
  })

  it.each([
    ['aktiv', active('a'), 'waiting', undefined, true],
    ['Nachholen offen', active('a', 'v1', { status: 'waiting' }), 'needs-you', undefined, true],
    ['alte Fassung aktiv', active('a', 'v0'), 'paused', 'version', false],
    ['andere Rechte', active('a', 'v1', { status: 'paused', reason: 'rights' }), 'paused', 'rights', false],
    ['ohne Grund', active('a', 'v1', { status: 'paused' }), 'paused', 'check', false],
    ['nicht eingeschaltet', undefined, 'off', undefined, false]
  ] as const)('kennt Zustand und Grund: %s', (_, activation, state, reason, on) => {
    const [row] = listAutopilots([entry('a', 'v1')], activation ? [activation] : [], [])
    expect([row?.state, row?.reason, row && isOn(row)]).toEqual([state, reason, on])
  })

  it('zeigt, was dich braucht, vor dem, was läuft, und sonst den letzten Lauf', () => {
    const state = (...runs: MonitoredRun[]) => listAutopilots([entry('a', 'v1')], [active('a')], runs)[0]
    const watching = JSON.stringify({ wait: true, stamp: '', due: 0 })
    expect(state(run('a', 'running', 1), run('b', 'failed', 2))?.state).toBe('running')
    expect(state(run('a', 'waiting', 1, { pending: pending(watching) }))?.state).toBe('running')
    const own = { runId: 'r', revision: 1, invocationId: 1, nodeId: 'step', sessionId: 'abc' }
    const checking = JSON.stringify({ facts: true, ...own, since: 1, due: 2 })
    expect(state(run('a', 'waiting', 1, { pending: pending(checking) }))?.state).toBe('running')
    expect(state(run('a', 'waiting', 1, { pending: pending(JSON.stringify(own)) }))?.state).toBe('needs-you')
    expect(state(run('a', 'running', 2), run('a', 'waiting', 1, { pending: pending('Gut so?') }))?.state).toBe(
      'needs-you'
    )
    expect(state(run('a', 'completed', 1), run('a', 'completed', 5))?.run).toEqual({
      id: 'r5',
      blockedBy: undefined,
      phase: 'finished',
      at: 15,
      pull: undefined
    })
  })

  it('zeigt Läufe von Hand nicht als Lauf des Autopiloten', () => {
    const { usage, run: manual } = run('a', 'running', 1)
    const { occurrence: _occurrence, ...rest } = manual
    expect(listAutopilots([entry('a', 'v1')], [active('a')], [{ usage, run: rest }])[0]).toMatchObject({
      state: 'waiting',
      run: undefined
    })
  })

  it('nennt den Pull Request, wenn der Auslöser seine Nummer an den Lauf gab', () => {
    const trigger = { kind: 'event', event: 'pull-requests.merged', inputs: { pr: 'number' } }
    const [row] = listAutopilots([entry('a', 'v1')], [active('a')], [run('a', 'running', 1, {}, trigger)])
    expect(row?.run?.pull).toBe(341)
  })
})

it('ein Lauf, der nur auf das Fenster wartet, läuft; sein Pull Request steht am Lauf (workflows/74)', () => {
  const rejected = pending('').map(({ questionId: _, ...entry }) => ({ ...entry, status: 'rejected' as const }))
  const item = run('a', 'blocked', 1, { pending: rejected })
  const { checkpoints } = item.run
  const held = (blockedBy: 'window' | 'worktree-changed') => {
    const last = checkpoints.map((point) => ({ ...point, blockedBy }))
    const pull = v.parse(pullOriginSchema, { number: '7', branch: 'feature/7' })
    return listAutopilots(
      [entry('a', 'v1')],
      [active('a')],
      [{ ...item, run: { ...item.run, pull, checkpoints: last } }]
    )
  }
  expect(held('window')[0]).toMatchObject({ state: 'running', run: { pull: 7, blockedBy: undefined } })
  expect(held('worktree-changed')[0]).toMatchObject({
    state: 'needs-you',
    run: { id: 'r1', blockedBy: 'worktree-changed' }
  })
})

it('ein von Minimap angehaltener Lauf ist angehalten, ein von Hand pausierter braucht dich (workflows/84, 90)', () => {
  const item = run('a', 'paused', 1)
  const paused = (extra: object) => {
    const checkpoints = item.run.checkpoints.map((point) => ({ ...point, kind: 'pause' as const, ...extra }))
    return listAutopilots([entry('a', 'v1')], [active('a')], [{ ...item, run: { ...item.run, checkpoints } }])[0]
  }
  expect(paused({ halt: { reason: 'fastlane', phase: 'halted', sessions: [] } })?.state).toBe('halted')
  expect(paused({})?.state).toBe('needs-you')
})

it('nennt den laufenden Lauf vor dem angehaltenen (workflows/90)', () => {
  const item = run('a', 'paused', 5)
  const halt = { reason: 'fastlane' as const, phase: 'halted' as const, sessions: [] }
  const checkpoints = item.run.checkpoints.map((point) => ({ ...point, halt }))
  const halted = { ...item, run: { ...item.run, runId: 'alt', checkpoints } }
  const stateWith = (...items: (typeof item)[]) => listAutopilots([entry('a', 'v1')], [active('a')], items)[0]?.state
  expect(stateWith(halted, run('a', 'completed', 9))).toBe('halted')
  expect(stateWith(halted, run('a', 'running', 1))).toBe('running')
})
