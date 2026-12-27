import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { fakeApi } from '@tests/unit/api-module'
import { contract } from '@src/shared/contract'
import { followOnce, useFollowers, type Follower } from '@src/renderer/src/composables/use-followers'
import { useDeletingStore } from '@src/renderer/src/stores/deleting'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useEntryMenuStore } from '@src/renderer/src/stores/entry-menu'
import { useExplorerStore } from '@src/renderer/src/stores/explorer'
import { useLayoutMemoryStore } from '@src/renderer/src/stores/layout-memory'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useSessionMenuStore } from '@src/renderer/src/stores/session-menu'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useStartupStore } from '@src/renderer/src/stores/startup'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

/** Jedes Ereignis des Vertrags, wie die Fake-API es nennt (`bereich.name`). */
const eventNames = Object.entries(contract).flatMap(([area, entries]) =>
  Object.entries(entries)
    .filter(([, entry]) => entry.kind === 'event')
    .map(([name]) => `${area}.${name}` as Parameters<ReturnType<typeof fakeApi>['listeners']>[0])
)
/** Die Ereignisse mit Anmeldungen und ihre Zahl. */
const heard = (): Record<string, number> =>
  Object.fromEntries(
    eventNames.map((name) => [name, fakeApi().listeners(name)] as const).filter(([, count]) => count > 0)
  )

/** Die Stores, die dem Hauptprozess folgen: in `App` und in `EnvironmentView` (architecture/100). */
const followers = (): Follower[] => [
  useSettingsStore(),
  useStartupStore(),
  useEditingStore(),
  useDeletingStore(),
  useTerminalsStore(),
  useNewSessionStore(),
  useDialogsStore(),
  useSessionMenuStore(),
  useEntryMenuStore(),
  useWorkflowBoardStore(),
  useSessionsStore(),
  useExplorerStore(),
  useLayoutMemoryStore(),
  useSidebarStore()
]

beforeEach(() => setActivePinia(createPinia()))

describe('Stores folgen dem Hauptprozess in einem Scope (architecture/100)', () => {
  it('meldet jeden Zuhörer mit dem Scope ab, auch den am Fenster', async () => {
    const add = vi.spyOn(window, 'addEventListener')
    const remove = vi.spyOn(window, 'removeEventListener')
    const owner = effectScope()
    owner.run(() => useFollowers(followers()))
    await nextTick()
    expect(Object.keys(heard()).length).toBeGreaterThan(10)

    owner.stop()
    expect(heard()).toEqual({})
    const added = add.mock.calls.filter(([type]) => type === 'resize')
    expect(added).toHaveLength(1)
    expect(remove.mock.calls.filter(([type]) => type === 'resize')).toEqual(added)
  })

  it('folgt nach dem Abbau einem neuen Besitzer wieder, einmal je Scope', () => {
    const first = effectScope()
    first.run(() => useFollowers(followers()))
    const before = heard()
    first.stop()

    const next = effectScope()
    next.run(() => {
      useFollowers(followers())
      useFollowers(followers())
    })
    expect(heard()).toEqual(before)
    next.stop()
    expect(heard()).toEqual({})
  })
})

describe('followOnce', () => {
  it('meldet einmal je Scope an und mit ihm ab', () => {
    const stop = vi.fn()
    const start = vi.fn(() => [stop])
    const owner = effectScope()
    const follow = followOnce(start)
    owner.run(() => {
      follow()
      follow()
    })
    expect(start).toHaveBeenCalledOnce()
    owner.stop()
    expect(stop).toHaveBeenCalledOnce()
  })
})
