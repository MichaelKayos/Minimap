import { expect, it, vi } from 'vitest'
import { createActivityLedger } from '@src/shared/registration'
import { projectMap } from '@src/shared/contract/project-map'
import { switchesOff } from '@tests/support/switched-plugins'
import { absolutePath, ROOT_ENTRY } from '@src/shared/brands'
import { localEvents } from '@src/main/page/local-events'
import { createEventSink } from '@src/main/page/event-sink'
import { fakePage } from '@tests/fakes/connection'
import { memoryFiles } from '@tests/fakes/memory-files'
import { session } from '@tests/unit/builders'
import { allRoutes } from './all-routes'

function setup(disabled = false) {
  const path = absolutePath('/a')
  let active = true
  const page = fakePage(1)
  const environmentList = vi.fn(async () => ({
    revision: 1,
    unavailable: disabled,
    sessions: Array.from({ length: 150 }, (_, i) => session({ id: String(i), status: 'free' }))
  }))
  let refresh: ((root: string) => void) | undefined
  const subscription = () => ({ dispose: vi.fn() })
  const projectId = vi.fn(async () => ({ reason: 'missing' }))
  const listWorktrees = vi.fn(async () => ({ value: '' }))
  const local = localEvents(vi.fn())
  const sink = createEventSink({ boot: 'karte', now: () => 1, outlets: [local] })
  const activity = createActivityLedger()
  const route = allRoutes({
    trackActivity: activity.start,
    localEvents: local,
    settings: { get: () => switchesOff(disabled ? ['pull-requests'] : []), onSet: () => () => {} },
    git: { workflow: { listWorktrees }, nativeFolders: { list: async () => ({ value: [] }) } },
    files: memoryFiles({}),
    registry: { environmentOf: () => (active ? { path } : null) },
    list: { environmentList, onListed: subscription },
    nativeSessions: {
      overview: { list: () => ({ sessions: [] }), onChanged: subscription },
      mailProviders: [],
      observe: subscription
    },
    worktrees: {
      viewsOf: () => [],
      onViewsChanged: (fn: (root: string) => void) => {
        refresh = fn
        return subscription()
      }
    },
    workContexts: { projectId, onFacts: subscription, onSettled: subscription },
    autopilot: { stateOf: () => ({ runs: [] }) },
    board: { read: async () => ({ features: [], tickets: [] }), watch: { onSnapshot: subscription } }
  })
  return {
    route,
    activity,
    sink,
    path,
    page,
    projectId,
    listWorktrees,
    environmentList,
    touch: () => refresh?.(path),
    close: () => {
      active = false
    }
  }
}
it('bilanziert zehn Öffnungen, bündelt Doppellieferungen und beendet auch noch wartende Timer', async () => {
  const { route, activity, page, path, sink, environmentList, touch, close } = setup()
  const rows = () => activity.read(path)
  const active = () => rows().filter((row) => row.ended === undefined)
  const change = () => sink.publish('files.changed', { environment: path, folder: ROOT_ENTRY })
  for (let n = 0; n < 10; n++) {
    await route.call(projectMap.show, { days: 30 }, page)
    expect(active()).toHaveLength(6)
    change()
    change()
    expect(active().filter((r) => r.source === 'projectRefresh')).toHaveLength(1)
    expect(active().find((r) => r.source === 'projectChanges')?.deliveries).toBe(2)
    if (n === 0) await vi.waitFor(() => expect(environmentList).toHaveBeenCalledTimes(2))
    await route.call(projectMap.hide, undefined, page)
    const snapshot = rows()
    touch()
    change()
    expect(active()).toEqual([])
    expect(rows()).toEqual(snapshot)
  }
  expect(rows()).toHaveLength(70)
  expect(rows().filter((r) => r.source === 'projectRefresh' && r.deliveries === 1)).toHaveLength(1)
  expect(activity.read('/fremd')).toEqual([])
  close()
  expect(await route.call(projectMap.show, { days: 30 }, page)).toEqual({ reason: 'no-environment' })
  await new Promise((resolve) => setTimeout(resolve, 80))
  expect(environmentList).toHaveBeenCalledTimes(11)
  expect(active()).toEqual([])
})

it('reagiert nur im eigenen Ordner auf Dateimeldungen und beendet den Empfang beim Ausblenden', async () => {
  const { route, page, path, sink, environmentList } = setup()
  await route.call(projectMap.show, { days: 30 }, page)
  const changed = (environment: typeof path) => sink.publish('files.changed', { environment, folder: ROOT_ENTRY })
  changed(absolutePath('/anders'))
  await new Promise((resolve) => setTimeout(resolve, 80))
  expect(environmentList).toHaveBeenCalledTimes(1)
  changed(path)
  changed(path)
  await vi.waitFor(() => expect(environmentList).toHaveBeenCalledTimes(2))
  await route.call(projectMap.hide, undefined, page)
  changed(path)
  await new Promise((resolve) => setTimeout(resolve, 80))
  expect(environmentList).toHaveBeenCalledTimes(2)
})

it('schließt gesperrte Anbieter aus und liest bei abgeschalteter Erweiterung keine PR-Dateien', async () => {
  const { route, page, listWorktrees, projectId } = setup(true)
  const result = await route.call(projectMap.show, { days: 30 }, page)
  expect(result).toMatchObject({ nodes: [] })
  expect(listWorktrees).not.toHaveBeenCalled()
  expect(projectId).not.toHaveBeenCalled()
})
it('liest 150 Sessions einmal je Stand, bündelt Änderungen und beendet das Abo', async () => {
  const { route, page, projectId, listWorktrees, environmentList, touch, close } = setup()
  const data = await route.call(projectMap.show, { days: 30 }, page)
  expect('nodes' in data && data.nodes.filter((n) => n.stage === 'session')).toHaveLength(150)
  expect(environmentList).toHaveBeenCalledTimes(1)
  expect(projectId).not.toHaveBeenCalled()
  expect(listWorktrees).toHaveBeenCalledTimes(1)
  touch()
  touch()
  await vi.waitFor(() => expect(page.send.mock.calls.some(([name]) => name === projectMap.snapshot.channel)).toBe(true))
  expect(environmentList).toHaveBeenCalledTimes(2)
  await route.call(projectMap.hide, undefined, page)
  touch()
  close()
  expect(await route.call(projectMap.show, { days: 30 }, page)).toEqual({ reason: 'no-environment' })
  expect(environmentList).toHaveBeenCalledTimes(2)
})

it('nennt bei Plänen eines unbekannten Features keine und ohne Umgebung den Grund', async () => {
  const { route, page, close } = setup()
  expect(await route.call(projectMap.plans, { feature: 'fremd' }, page)).toEqual({ plans: [] })
  close()
  expect(await route.call(projectMap.plans, { feature: 'fremd' }, page)).toEqual({ reason: 'no-environment' })
})
