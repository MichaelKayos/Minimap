import { graph, node } from '../workflows/engine/graph.testutil'
import { expect, it } from 'vitest'
import { simulateWorkflow } from '@src/shared/studio/ecs-simulation'
import { simulationPlan } from '@src/shared/studio/ecs-simulation-plan'

const plan = simulationPlan(['a', 'b'], '1')
const signals = [
  { at: 3, node: 'a', name: 'test', data: { x: 1 }, confirm: true },
  { at: 3, node: 'b', name: 'result', data: { x: 2 } }
]

it('hält Fassung und Eingaben fest und akzeptiert nur die aktuelle Antwort einmal', () => {
  const def = structuredClone(plan)
  const events = structuredClone(signals)
  const preview = simulateWorkflow(def, events)
  def.nodes.length = 0
  events.reverse()
  preview.run()
  const key = preview.read().question!
  expect(preview.read().status).toBe('waiting')
  preview.answer(key, true)
  preview.answer(key, false)
  preview.run()
  const done = preview.read()
  expect(done.status).toBe('completed')
  expect(done.trace.map((t) => t.kind)).toEqual(['start', 'step', 'waiting', 'answer', 'step', 'completed'])
  preview.restart()
  preview.pause()
  preview.step()
  expect(preview.read().trace).toHaveLength(1)
  preview.resume()
  preview.step()
  preview.answer(key, false)
  expect(preview.read().status).toBe('waiting')
  preview.answer(preview.read().question!, true)
  preview.step()
  expect(preview.read()).toEqual(done)
})
it('stoppt bei Ablehnung und Abbruch ohne Folgeaktionen', () => {
  const run = simulateWorkflow(plan, signals)
  run.run()
  run.answer(run.read().question!, false)
  run.run()
  expect(run.read().trace.at(-1)?.name).toBe('denied')
  run.restart()
  run.run()
  run.cancel()
  expect(run.read().status).toBe('aborted')
})
it('beendet selbst eine endlose Rückkante ohne externe Wirkungen', () => {
  const cycle = graph(
    [node('a', 'service', { outputs: [{ name: 'ok', type: 'boolean' }] }), node('x', 'exclusive')],
    ['s|a', 'a|x', 'x|e|a.ok == true', 'x|a']
  )
  const run = simulateWorkflow(
    cycle,
    Array.from({ length: 128 }, () => ({ node: 'a', at: 10, name: 'test', data: { ok: false } }))
  )
  run.run()
  expect(run.read().trace.at(-1)?.name).toBe('limit')
  expect(run.read().trace.length).toBeLessThan(128)
})

it('begrenzt Zeit und wiederholte Schritte', () => {
  const run = simulateWorkflow(plan, [{ ...signals[0]!, at: 60001 }])
  run.run()
  expect(run.read().trace.at(-1)?.name).toBe('time')
  const ids = Array.from({ length: 135 }, (_, i) => 'n' + i)
  const long = simulateWorkflow(
    simulationPlan(ids, '1'),
    ids.map((node) => ({ node, at: 1, name: 'test', data: {} }))
  )
  long.run()
  expect(long.read().trace.at(-1)?.name).toBe('limit')
})
