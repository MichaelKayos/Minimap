import { it, expect, describe } from 'vitest'
import { startWorkflow, advanceWorkflow, readEngineState, restartWorkflow } from '@src/shared/workflows/engine'
import { node, graph, ok, next, ref, task } from './graph.testutil'

describe('Antworten und Wiederaufnahme', () => {
  it('hält bei Rückfragen an und setzt nur nach passender Antwort genau einmal fort', () => {
    const def = task()
    const { state } = ok(startWorkflow(def, 'r'))
    const waiting = next(def, state, { kind: 'ask', ...ref(state), questionId: 'q' })
    expect(waiting.state.status).toBe('waiting')
    expect(waiting.commands).toEqual([])
    const event = { kind: 'answer', ...ref(state), questionId: 'q', answer: 'yes' } as const
    expect(advanceWorkflow(def, waiting.state, { ...event, questionId: 'wrong' })).toEqual({ reason: 'stale' })
    expect(advanceWorkflow(def, waiting.state, { kind: 'complete', ...ref(state) })).toEqual({ reason: 'stale' })
    const resumed = next(def, waiting.state, event)
    expect(resumed.commands).toMatchObject([{ kind: 'resume', answer: 'yes' }])
    expect(advanceWorkflow(def, resumed.state, event)).toEqual({ reason: 'stale' })
    expect(next(def, resumed.state, { kind: 'complete', ...ref(resumed.state) }).state.status).toBe('completed')
  })
  it.each([
    ['fail', 'failed'],
    ['reject', 'rejected']
  ] as const)('erlaubt nach %s nur bewusstes Wiederholen', (kind, status) => {
    const def = task()
    const { state } = ok(startWorkflow(def, 'r'))
    const result = next(def, state, { kind, ...ref(state) })
    expect(result.state.status).toBe(status)
    expect(result.commands).toEqual([])
    const retried = next(def, result.state, { kind: 'retry', ...ref(state), safeToRepeat: true })
    expect(retried.commands).toHaveLength(1)
    expect(advanceWorkflow(def, retried.state, { kind: 'complete', ...ref(state) })).toEqual({ reason: 'stale' })
    expect(restartWorkflow(def, result.state, 'r')).toEqual({ reason: 'unsafeRestart' })
    expect(ok(restartWorkflow(def, result.state, 'new')).state.runId).toBe('new')
  })
  it('hält einen unbekannten Start zur Klärung fest und startet ihn nicht neu', () => {
    const def = task()
    const { state } = ok(startWorkflow(def, 'r'))
    const pending = next(def, state, { kind: 'unknown', ...ref(state) })
    expect(pending.state.status).toBe('blocked')
    expect(advanceWorkflow(def, pending.state, { kind: 'retry', ...ref(state), safeToRepeat: true })).toHaveProperty(
      'reason'
    )
    expect(restartWorkflow(def, pending.state, 'new')).toEqual({ reason: 'unsafeRestart' })
    expect(next(def, pending.state, { kind: 'reconcile', ...ref(state), outcome: 'completed' }).state.status).toBe(
      'completed'
    )
  })
  it('löscht überholte Ergebnisse bei Revision und entwertet alte Antworten', () => {
    const def = graph([node('a'), node('review', 'human')], ['s|a', 'a|review', 'review|e'])
    const { state } = ok(startWorkflow(def, 'r'))
    const review = next(def, state, { kind: 'complete', ...ref(state), outputs: { answer: 1 } })
    const revised = next(def, review.state, { kind: 'revise', ...ref(review.state), targetId: 'a', safeToRepeat: true })
    expect(revised.state.values['a.answer']).toBeUndefined()
    expect(revised.state.revision).toBe(1)
    expect(revised.commands[0]?.nodeId).toBe('a')
    expect(advanceWorkflow(def, revised.state, { kind: 'complete', ...ref(review.state) })).toEqual({ reason: 'stale' })
  })
  it('nimmt in der Pause auch eine Revision an und führt sie erst danach aus', () => {
    const def = graph([node('a'), node('review', 'human')], ['s|a', 'a|review', 'review|e'])
    const { state } = ok(startWorkflow(def, 'r'))
    const review = next(def, state, { kind: 'complete', ...ref(state) })
    const paused = next(def, review.state, { kind: 'pause', runId: 'r', revision: 0 })
    const revised = next(def, paused.state, { kind: 'revise', ...ref(paused.state), targetId: 'a', safeToRepeat: true })
    expect(revised.commands).toEqual([])
    expect(revised.state.status).toBe('paused')
    const resumed = next(def, revised.state, { kind: 'resume', runId: 'r', revision: 1 })
    expect(resumed.commands[0]?.nodeId).toBe('a')
  })
  it('nimmt in der Pause Ergebnisse an und startet erst nach dem Fortsetzen', () => {
    const def = graph([node('a'), node('b')], ['s|a', 'a|b', 'b|e'])
    const { state } = ok(startWorkflow(def, 'r'))
    const control = { runId: 'r', revision: 0 }
    const paused = next(def, state, { kind: 'pause', ...control })
    const received = next(def, paused.state, { kind: 'complete', ...ref(state) })
    expect(received.commands).toEqual([])
    expect(next(def, received.state, { kind: 'resume', ...control }).commands[0]?.nodeId).toBe('b')
    for (const kind of ['stop', 'cancel'] as const) {
      const ended = next(def, state, { kind, ...control })
      expect(ended.state.status).toBe(kind === 'cancel' ? 'cancelled' : 'stopped')
      expect(advanceWorkflow(def, ended.state, { kind: 'complete', ...ref(state) })).toHaveProperty('reason')
    }
  })
  it('liest gespeicherten Zustand und verweigert beschädigte oder doppelte Aufträge', () => {
    const { state } = ok(startWorkflow(task(), 'r'))
    expect(readEngineState(JSON.parse(JSON.stringify(state)))).toEqual({ state })
    expect(readEngineState({})).toEqual({ reason: 'invalidState' })
    expect(readEngineState({ ...state, pending: [...state.pending, ...state.pending] })).toEqual({
      reason: 'invalidState'
    })
    expect(readEngineState({ ...state, tokens: [] })).toEqual({ reason: 'invalidState' })
  })

  it('erlaubt nach Stopp erst nach Abgleich einen neuen Lauf ohne den alten fortzusetzen', () => {
    const def = task()
    const { state } = ok(startWorkflow(def, 'r'))
    const stopped = next(def, state, { kind: 'stop', runId: 'r', revision: 0 })
    expect(restartWorkflow(def, stopped.state, 'other')).toEqual({ reason: 'unsafeRestart' })
    const checked = next(def, stopped.state, { kind: 'reconcile', ...ref(state), outcome: 'completed' })
    expect(checked.commands).toEqual([])
    expect(checked.state.status).toBe('stopped')
    expect(ok(restartWorkflow(def, checked.state, 'other')).commands).toHaveLength(1)
  })
})
