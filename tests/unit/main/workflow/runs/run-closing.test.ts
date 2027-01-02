/** Die Umgebung schließt, während ein Aufruf des Monitors noch wartet oder ein Auftrag läuft (workflow-board/77). */
import { absolutePath } from '@src/shared/brands'
import { activateGranted } from '@tests/support/granted-runs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createInterceptors, localInterceptor } from '@src/main/workflows/intercept/registry'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { ok, pending, root, runsWorld, service, workflow } from './runs-harness'

const step = workflow([service('eins')])

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())
const flush = () => vi.advanceTimersByTimeAsync(100)

/** Ein Eingreifer vor jedem Lauf, der erst antwortet, wenn der Test es sagt; danach antwortet er sofort. */
async function asking(definition: WorkflowDefinition = step) {
  const interceptors = createInterceptors()
  const waiting: (() => void)[] = []
  let open = false
  const asked = vi.fn(async () => {
    if (!open) await new Promise<void>((done) => waiting.push(done))
    return { allow: true }
  })
  interceptors.add(localInterceptor({ id: 'pruefer', level: 'run', reasons: [] }, asked), 0)
  const world = await runsWorld(definition, {}, () => ({ interceptors }))
  return {
    ...{ world, asked },
    answer() {
      open = true
      for (const done of waiting.splice(0)) done()
    }
  }
}

describe('ein Start wartet noch auf einen Eingreifer', () => {
  it('schließt die Umgebung und öffnet wieder, beginnt genau ein Lauf, und Stoppen erreicht seinen Auftrag', async () => {
    const { world, asked, answer } = await asking()
    pending(world.execute)
    const begun = world.begin()
    await vi.waitFor(() => expect(asked).toHaveBeenCalledOnce())
    world.closeEnvironment()
    world.openEnvironment()
    answer()
    const runId = await begun
    await vi.waitFor(() => expect(world.execute).toHaveBeenCalledOnce())
    expect(world.runs()).toHaveLength(1)
    const { sequence } = world.last()!
    ok(await world.app.ask(root, (runs) => runs.control({ kind: 'stop', runId, sequence })))
    expect(world.execute.mock.lastCall?.[0].signal?.aborted).toBe(true)
  })

  it('bleibt sie zu, beginnt nichts mehr', async () => {
    const { world, asked, answer } = await asking()
    const begun = world.begin()
    const refused = expect(begun).rejects.toThrow('changed')
    await vi.waitFor(() => expect(asked).toHaveBeenCalledOnce())
    world.closeEnvironment()
    answer()
    await refused
    expect(world.runs()).toEqual([])
    expect(vi.getTimerCount()).toBe(0)
  })
})

it('ein Zeitplan wartet noch: Nach Schließen und Öffnen startet er einmal, in demselben Monitor', async () => {
  const everyHour = { kind: 'schedule', minutes: 60, missed: 'latest', limit: 1 }
  const { world, asked, answer } = await asking(workflow([service('eins')], everyHour))
  const { plan } = ok(await world.app.ask(root, (runs) => runs.preview(world.version)))
  const keys = plan.permissions.map(({ key }) => key)
  ok(
    await world.app.ask(root, (runs) =>
      activateGranted({ grant: runs.grant, triggers: runs }, { plan, keys, values: {} })
    )
  )
  await vi.advanceTimersByTimeAsync(60 * 60_000 + 5000)
  expect(asked).toHaveBeenCalledOnce()
  world.closeEnvironment()
  world.openEnvironment()
  await vi.advanceTimersByTimeAsync(10_000)
  expect(asked).toHaveBeenCalledOnce()
  answer()
  await vi.advanceTimersByTimeAsync(10_000)
  expect(world.runs()).toHaveLength(1)
})

it('nennt die Aufträge unterwegs, auch nachdem ihre Umgebung schloss, bis sie zu Ende sind', async () => {
  const world = await runsWorld(step)
  const answer = pending(world.execute)
  expect(world.app.runs.jobs()).toBe(0)
  await world.begin()
  await vi.waitFor(() => expect(world.execute).toHaveBeenCalledOnce())
  expect(world.app.runs.jobs()).toBe(1)
  expect(world.app.runs.jobs(root)).toBe(1)
  expect(world.app.runs.jobs(absolutePath('/anderes'))).toBe(0)
  world.closeEnvironment()
  expect(world.app.runs.jobs()).toBe(1)
  expect(world.app.runs.jobs(root)).toBe(1)
  expect(world.app.runs.jobs(absolutePath('/anderes'))).toBe(0)
  answer()
  await flush()
  expect(world.app.runs.jobs()).toBe(0)
})
