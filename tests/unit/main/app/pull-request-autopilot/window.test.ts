/** Mehrere Zweige eines unbeaufsichtigten Laufs, denen vor dem Senden das Fenster fehlt (workflows/74). */
import { expect, it, vi } from 'vitest'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { setUp } from './harness'

const box = { x: 1, y: 1, width: 20, height: 30 }
const settings = { prompt: 'Lies PR {{start.pr}}', rights: 'read-only', completion: 'confirmation' }
const trigger = {
  kind: 'event',
  event: 'pull-requests.label-added',
  where: { label: 'ready-for-dev' },
  inputs: { pr: 'number' }
}
/** Zwei Agentenschritte nebeneinander. */
const forked: WorkflowDefinition = {
  id: 'lesen',
  version: 'v1',
  name: 'Lesen',
  settings: { startFields: [{ name: 'pr', type: 'string', required: true }] },
  nodes: [
    { ...box, id: 'start', kind: 'start', settings: { trigger } },
    { ...box, id: 'fork', kind: 'parallel' },
    { ...box, id: 'left', kind: 'prompt', settings },
    { ...box, id: 'right', kind: 'prompt', settings },
    { ...box, id: 'join', kind: 'parallel' },
    { ...box, id: 'end', kind: 'end' }
  ],
  lanes: [],
  flows: [
    ['start', 'fork'],
    ['fork', 'left'],
    ['fork', 'right'],
    ['left', 'join'],
    ['right', 'join'],
    ['join', 'end']
  ].map(([sourceId = '', targetId = '']) => ({ id: sourceId + '-' + targetId, sourceId, targetId }))
}

it('gehen alle weiter, sobald das Fenster wieder da ist', async () => {
  const { world, label, tick, runs, prepareWorkspace } = await setUp({ definitions: [forked] })
  const prepare = prepareWorkspace.getMockImplementation()
  prepareWorkspace.mockImplementation(async (input) => {
    world.gone = true
    return prepare ? prepare(input) : { reason: 'unavailable' }
  })
  await label(2)
  const last = () => runs()[0]?.checkpoints.at(-1)
  const held = () => runs()[0]?.checkpoints.filter(({ blockedBy }) => blockedBy === 'window') ?? []
  await vi.waitFor(() => expect(held()).toHaveLength(2))
  prepareWorkspace.mockReset().mockResolvedValue({ reason: 'fetch-failed' })
  world.gone = false
  await tick()
  await vi.waitFor(() => expect(prepareWorkspace).toHaveBeenCalledTimes(2))
  expect(new Set(prepareWorkspace.mock.calls.map(([{ node }]) => node.id))).toEqual(new Set(['left', 'right']))
  await vi.waitFor(() => expect(last()?.state.pending.map(({ status }) => status)).toEqual(['failed', 'failed']))
  // Danach fehlt nicht mehr das Fenster: Der Takt wiederholt nichts.
  await tick()
  expect(prepareWorkspace).toHaveBeenCalledTimes(2)
})
