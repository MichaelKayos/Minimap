import { it, expect, describe } from 'vitest'
import { startWorkflow, advanceWorkflow } from '@src/shared/workflows/engine'
import { node, graph, ok, next, ref, task } from './graph.testutil'

describe('Ablaufsteuerung', () => {
  it('wartet bei parallelen Zweigen bis zur letzten Antwort und startet den Nachfolger genau einmal', () => {
    const def = graph(
      [
        node('split', 'parallel'),
        node('a', 'human'),
        node('b', 'agent'),
        node('join', 'parallel'),
        node('c', 'prompt')
      ],
      ['s|split', 'split|a', 'split|b', 'a|join', 'b|join', 'join|c', 'c|e']
    )
    const first = ok(startWorkflow(def, 'r'))
    expect(first).toEqual(startWorkflow(def, 'r'))
    expect(first.commands.map((c) => c.nodeId)).toEqual(['a', 'b'])
    const event = { kind: 'complete', ...ref(first.state, 1) } as const
    const partial = next(def, first.state, event)
    expect(partial.commands).toEqual([])
    expect(first.state.pending).toHaveLength(2)
    expect(advanceWorkflow(def, partial.state, event)).toEqual({ reason: 'stale' })
    const last = next(def, partial.state, { kind: 'complete', ...ref(partial.state) })
    expect(last.commands.map((c) => c.nodeId)).toEqual(['c'])
    expect(next(def, last.state, { kind: 'complete', ...ref(last.state) }).state.status).toBe('completed')
  })
  it('führt einen eingebetteten Teilprozess bis zum Ende und beauftragt erst dann den Aufruf', () => {
    const def = graph(
      [
        node('sub', 'subprocess'),
        node('in', 'start', {}, 'sub'),
        node('inner', 'service', {}, 'sub'),
        node('out', 'end', {}, 'sub'),
        node('call', 'call')
      ],
      ['s|sub', 'in|inner', 'inner|out', 'sub|call', 'call|e']
    )
    const { state, commands } = ok(startWorkflow(def, 'r'))
    expect(commands[0]?.nodeId).toBe('inner')
    const after = next(def, state, { kind: 'complete', ...ref(state) })
    expect(after.commands[0]?.nodeId).toBe('call')
  })
  it('wertet Bedingungen nach jeder Runde neu aus und begrenzt Schleifen', () => {
    const def = graph(
      [node('a', 'service', { outputs: [{ name: 'ok', type: 'boolean' }] }), node('x', 'exclusive')],
      ['s|a', 'a|x', 'x|e|a.ok == true', 'x|a']
    )
    const { state } = ok(startWorkflow(def, 'r'))
    const loop = next(def, state, { kind: 'complete', ...ref(state), outputs: { ok: false } })
    expect(loop.commands[0]?.nodeId).toBe('a')
    const missing = next(def, loop.state, { kind: 'complete', ...ref(loop.state) })
    expect(missing.state.status).toBe('blocked')
    expect(missing.commands).toEqual([])
    expect(next(def, loop.state, { kind: 'complete', ...ref(loop.state), outputs: { ok: true } }).state.status).toBe(
      'completed'
    )
    expect(ok(startWorkflow(def, 'r', {}, { maxSteps: 1 })).state.status).toBe('blocked')
  })
  it('ordnet parallele Listeneinträge nach Abhängigkeiten und begrenzt die gleichzeitigen Aufträge', () => {
    const def = task({
      taskList: [{ id: 'one' }, { id: 'two' }, { id: 'three', dependsOn: ['one', 'two'] }, { id: 'four' }],
      maxParallel: 2
    })
    const { state, commands } = ok(startWorkflow(def, 'r'))
    expect(commands.map((c) => c.itemId)).toEqual(['one', 'two'])
    const second = next(def, state, { kind: 'complete', ...ref(state), outputs: { ok: true } })
    expect(second.commands.map((c) => c.itemId)).toEqual(['four'])
    const third = next(def, second.state, { kind: 'complete', ...ref(second.state) })
    expect(third.commands.map((c) => c.itemId)).toEqual(['three'])
    expect(third.state.values['a.one.ok']).toBe(true)
  })
  it.each([
    ['fail', 'onError'],
    ['timeout', 'onTimeout']
  ] as const)('nimmt bei %s nur den angehefteten Pfad', (kind, key) => {
    const def = graph(
      [node('a', 'service', { [key]: 'f2' }), node('recover')],
      ['s|a', 'a|e', 'a|recover', 'recover|e']
    )
    const { state } = ok(startWorkflow(def, 'r'))
    expect(next(def, state, { kind, ...ref(state) }).commands.map((c) => c.nodeId)).toEqual(['recover'])
    expect(next(def, state, { kind: 'complete', ...ref(state) }).state.status).toBe('completed')
  })
})
