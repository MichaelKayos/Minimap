/** Das Fenster schließt, während Minimap einen Start prüft oder den Schritt vorbereitet (workflows/74). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { labels, pull } from '@tests/fakes/watched-pulls'
import { machine, setUp } from './harness'

type App = Awaited<ReturnType<typeof setUp>>
const ready = pull(2, { labels: labels('ready-for-dev') })
/** So oft liest Minimap die Definition zwischen dem Ereignis und dem Senden mindestens. */
const reads = Array.from({ length: 13 }, (_, index) => index + 1)

const DAY = 24 * 60 * 60_000
const box = { x: 1, y: 1, width: 20, height: 30 }
const daily: WorkflowDefinition = {
  id: 'daily',
  version: 'v1',
  name: 'Täglich',
  nodes: [
    {
      ...box,
      id: 'start',
      kind: 'start',
      settings: { trigger: { kind: 'schedule', minutes: 1440, missed: 'latest', limit: 1 } }
    },
    {
      ...box,
      id: 'job',
      kind: 'prompt',
      settings: { prompt: 'Räum auf', rights: 'read-only', completion: 'confirmation' }
    },
    { ...box, id: 'end', kind: 'end' }
  ],
  lanes: [],
  flows: [
    { id: 'one', sourceId: 'start', targetId: 'job' },
    { id: 'two', sourceId: 'job', targetId: 'end' }
  ]
}

const reasons = (app: App) => app.runs().map((run) => run.checkpoints.at(-1)?.blockedBy)

/** Ab jetzt schließt das Fenster beim Lesen Nummer `count`. */
function closeAt({ world }: App, count: number) {
  let left = count
  world.reading = () => {
    left -= 1
    world.gone ||= left === 0
  }
}

/** Bis zum Senden kam es nicht, und ausgesetzt ist auch nichts: Es fehlt nur das Fenster. */
async function waits(app: App) {
  await vi.waitFor(() => expect(app.world.gone).toBe(true))
  await vi.waitFor(() => expect(app.runs().every((run) => run.checkpoints.length > 1)).toBe(true))
  expect(app.start).not.toHaveBeenCalled()
  expect(app.row()).toMatchObject({ status: 'active' })
  expect(reasons(app).filter((reason) => reason !== 'window')).toEqual([])
}

/** Das Label kommt, und beim Lesen Nummer `count` schließt das Fenster. */
async function closedAt(count: number, known = machine()) {
  const app = await setUp({ machine: known })
  closeAt(app, count)
  await app.read(ready)
  await waits(app)
  return app
}

async function startsOnce(app: App) {
  await vi.waitFor(async () => {
    await app.tick()
    expect(app.start).toHaveBeenCalledOnce()
  })
  await app.tick()
  expect(app.start).toHaveBeenCalledOnce()
  expect(app.runs()).toHaveLength(1)
}

describe('Das Fenster schließt beim Lesen vor dem Senden', () => {
  it.each(reads)('Nummer %i: Ist es wieder da, startet genau eine Session', async (count) => {
    const app = await closedAt(count)
    app.world.gone = false
    await startsOnce(app)
  })

  it.each(reads)('Nummer %i: Nach einem Neustart startet genau eine Session', async (count) => {
    const known = machine()
    const before = await closedAt(count, known)
    before.quit()
    const after = await setUp({ machine: known, pulls: [ready] })
    await after.app.monitor.open(after.page)
    await startsOnce(after)
  })

  it.each(reads)('Nummer %i beim Öffnen: Das Verpasste startet, wenn das Fenster wieder da ist', async (count) => {
    const known = machine()
    const before = await setUp({ machine: known })
    before.world.gone = true
    await before.read(ready)
    before.quit()
    const app = await setUp({ machine: known, pulls: [ready] })
    closeAt(app, count)
    await app.app.monitor.open(app.page)
    await waits(app)
    app.world.gone = false
    await startsOnce(app)
  })
})

it('setzt auch dann nicht aus, wenn die Fassung beim Lesen ohne Fenster fehlt', async () => {
  const app = await setUp()
  app.world.reading = () => {
    app.world.gone = true
    app.world.missing = true
  }
  await app.read(ready)
  expect(app.row()).toMatchObject({ status: 'active' })
  Object.assign(app.world, { gone: false, missing: false, reading: () => undefined })
  await startsOnce(app)
})

describe('Ein Termin', () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }))
  afterEach(() => void vi.useRealTimers())

  // Ohne Worktree liest ein Termin seltener.
  it.each(reads.slice(0, 11))(
    'wartet, wenn das Fenster beim Lesen Nummer %i schließt, und startet danach einmal',
    async (count) => {
      const app = await setUp({ definitions: [daily] })
      vi.setSystemTime(Date.now() + DAY)
      closeAt(app, count)
      await app.tick()
      await waits(app)
      app.world.gone = false
      await startsOnce(app)
    }
  )
})

it('hält einen Lauf, dessen Auftrag schon draußen sein kann, nicht wegen des Fensters an', async () => {
  const app = await setUp()
  const send = app.start.getMockImplementation()
  app.start.mockImplementationOnce(async (...call) => {
    app.world.gone = true
    return send?.(...call) ?? { stdout: '', stderr: '', exitCode: 1 }
  })
  await app.read(ready)
  const state = () => app.runs()[0]?.checkpoints.at(-1)
  await vi.waitFor(() => expect(state()?.state.pending[0]?.status).toBe('unknown'))
  expect(state()?.blockedBy).toBeUndefined()
  app.world.gone = false
  await app.tick()
  expect(app.start).toHaveBeenCalledOnce()
})
