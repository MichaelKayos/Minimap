import { it, expect, describe } from 'vitest'
import { startWorkflow, advanceWorkflow, readEngineState } from '@src/shared/workflows/engine'
import { node, graph, ok, next, ref, task } from './graph.testutil'

describe('Grenzen der Ablaufsteuerung', () => {
  it('wartet auch bei verschachtelten, getrennten Enden auf alle Zweige', () => {
    const def = graph(
      [node('outer', 'parallel'), node('inner', 'parallel'), node('a'), node('b'), node('c')],
      ['s|outer', 'outer|a', 'outer|inner', 'inner|b', 'inner|c', 'a|e', 'b|e', 'c|e']
    )
    const { state } = ok(startWorkflow(def, 'r'))
    expect(state.pending).toHaveLength(3)
    const first = next(def, state, { kind: 'complete', ...ref(state, 2) })
    const second = next(def, first.state, { kind: 'complete', ...ref(first.state, 1) })
    expect(second.state.status).toBe('running')
    expect(next(def, second.state, { kind: 'complete', ...ref(second.state) }).state.status).toBe('completed')
  })
  it('beachtet Abhängigkeiten über Zweige hinweg und lässt eine unabhängige Aufgabe weiterlaufen', () => {
    const def = graph(
      [node('fork', 'parallel'), node('a', 'service', { dependsOn: ['b'] }), node('b'), node('c')],
      ['s|fork', 'fork|a', 'fork|b', 'fork|c', 'a|e', 'b|e', 'c|e']
    )
    const { state, commands } = ok(startWorkflow(def, 'r', {}, { maxParallel: 2 }))
    expect(commands.map((c) => c.nodeId)).toEqual(['b', 'c'])
    const waiting = next(def, state, { kind: 'ask', ...ref(state, 1), questionId: 'q' })
    const following = next(def, waiting.state, { kind: 'complete', ...ref(state) })
    expect(following.commands.map((c) => c.nodeId)).toEqual(['a'])
    expect(following.state.pending[0]?.status).toBe('waiting')
  })
  it('sperrt einen unentscheidbaren Übergang und fehlerhafte Ausführungsregeln', () => {
    const def = graph([node('x', 'exclusive')], ['s|x', 'x|e|start.go == true'])
    def.settings = { startFields: [{ name: 'go', type: 'boolean' }] }
    expect(ok(startWorkflow(def, 'r')).state.status).toBe('blocked')
    expect(ok(startWorkflow(def, 'r', { 'start.go': true })).state.status).toBe('completed')
    expect(startWorkflow(task({ maxParallel: 0 }), 'r')).toEqual({ reason: 'invalidDefinition' })
    expect(startWorkflow(task({ onTimeout: 'missing' }), 'r')).toEqual({ reason: 'invalidDefinition' })
    expect(startWorkflow(task(), 'r', {}, { maxParallel: 0 })).toEqual({ reason: 'invalidState' })
    expect(startWorkflow({ ...def, flows: [] }, 'r')).toEqual({ reason: 'invalidDefinition' })
  })
  it('verhindert Start bei überschrittener Grenze und verweigert widersprüchliche Laufstände', () => {
    const def = task()
    const { state } = ok(startWorkflow(def, 'r'))
    const item = state.pending[0]
    if (!item) throw new Error('Auftrag fehlt')
    expect(advanceWorkflow(def, state, { kind: 'resume', runId: 'r', revision: 0 })).toEqual({
      reason: 'invalidTransition'
    })
    expect(advanceWorkflow({ ...def, version: 'v2' }, state, { kind: 'complete', ...ref(state) })).toEqual({
      reason: 'invalidDefinition'
    })
    expect(advanceWorkflow(def, state, { kind: 'revise', ...ref(state), targetId: 'a', safeToRepeat: true })).toEqual({
      reason: 'unsafeRestart'
    })
    for (const change of [
      { sequence: 0 },
      { steps: 1001 },
      { status: 'completed' },
      { pending: [{ ...item, revision: 1 }] },
      { pending: [{ ...item, status: 'waiting' }] }
    ]) {
      expect(readEngineState({ ...state, ...change })).toEqual({ reason: 'invalidState' })
    }
  })
})
