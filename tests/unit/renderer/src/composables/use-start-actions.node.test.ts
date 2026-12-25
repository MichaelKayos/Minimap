import { describe, expect, it, vi } from 'vitest'
import { useStartActions, type StartActionServices } from '@src/renderer/src/composables/use-start-actions'
import { UNDO_MS } from '@src/renderer/src/start/start-page'
import type { SandboxReply } from '@src/shared/sandbox/model'
import type { RecentEnvironment } from '@src/shared/environment'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((yes) => (resolve = yes))
  return { promise, resolve }
}

const environment = { path: '/projekte/minimap', name: 'minimap' } as RecentEnvironment

function setup(options: { focus?: boolean } = {}) {
  const timers: { run: () => void; ms: number; cancelled: boolean }[] = []
  const services = {
    choose: vi.fn(async (): Promise<unknown> => undefined),
    createSandbox: vi.fn(async (): Promise<SandboxReply> => ({ created: true })),
    open: vi.fn(async (_path: string): Promise<unknown> => undefined),
    forget: vi.fn(async (_path: string): Promise<unknown> => undefined),
    restore: vi.fn(async (_path: string): Promise<unknown> => undefined),
    setTimer: vi.fn((run: () => void, ms: number) => {
      const timer = { run, ms, cancelled: false }
      timers.push(timer)
      return () => void (timer.cancelled = true)
    }),
    listHasFocus: vi.fn(() => options.focus ?? false)
  } satisfies StartActionServices
  return { actions: useStartActions(services), services, timers }
}

describe('useStartActions: Öffnen auf der Startseite (infrastructure/24)', () => {
  it('sperrt, solange ein Ordner aus der Liste aufgeht, und öffnet keinen zweiten', async () => {
    const { actions, services } = setup()
    const opened = deferred<unknown>()
    services.open.mockReturnValueOnce(opened.promise)
    const first = actions.openRecent('/a')
    expect(actions.opening.value).toBe('/a')
    expect(actions.busy.value).toBe(true)
    await actions.openRecent('/b')
    await actions.chooseEnvironment()
    expect(services.open).toHaveBeenCalledTimes(1)
    expect(services.choose).not.toHaveBeenCalled()
    opened.resolve(undefined)
    await first
    expect(actions.opening.value).toBeUndefined()
    expect(actions.busy.value).toBe(false)
  })

  it('sperrt auch über den Ordnerdialog und meldet ein Scheitern als openFailed', async () => {
    const { actions, services } = setup()
    const chosen = deferred<unknown>()
    services.choose.mockReturnValueOnce(chosen.promise.then(() => Promise.reject(new Error('weg'))))
    const choosing = actions.chooseEnvironment()
    expect(actions.choosing.value).toBe(true)
    expect(actions.busy.value).toBe(true)
    chosen.resolve(undefined)
    await choosing
    expect(actions.choosing.value).toBe(false)
    expect(actions.actionFailure.value?.action).toBe('openFailed')
  })

  it('teilt den Riegel mit dem Sandbox-Projekt und meldet dessen Grund (ADR 0048)', async () => {
    const { actions, services } = setup()
    const created = deferred<SandboxReply>()
    services.createSandbox.mockReturnValueOnce(created.promise)
    const creating = actions.createSandbox()
    expect(actions.creatingSandbox.value).toBe(true)
    await actions.openRecent('/a')
    await actions.createSandbox()
    expect(services.open).not.toHaveBeenCalled()
    expect(services.createSandbox).toHaveBeenCalledTimes(1)
    created.resolve({ reason: 'no-git' })
    await creating
    expect(actions.creatingSandbox.value).toBe(false)
    expect(actions.busy.value).toBe(false)
    expect(actions.actionFailure.value).toEqual({ action: 'sandboxFailed', reason: 'no-git' })
  })

  it('meldet einen gescheiterten Aufruf des Sandbox-Projekts mit seinem Fehler', async () => {
    const { actions, services } = setup()
    services.createSandbox.mockRejectedValueOnce(new Error('weg'))
    await actions.createSandbox()
    expect(actions.actionFailure.value).toMatchObject({ reason: 'failed', error: { text: expect.any(String) } })
    await actions.createSandbox()
    expect(actions.actionFailure.value).toBeUndefined()
  })

  it('löscht den alten Hinweis, sobald etwas Neues beginnt', async () => {
    const { actions, services } = setup()
    services.open.mockRejectedValueOnce(new Error('weg'))
    await actions.openRecent('/a')
    expect(actions.actionFailure.value?.action).toBe('openFailed')
    await actions.openRecent('/a')
    expect(actions.actionFailure.value).toBeUndefined()
  })
})

describe('useStartActions: Entfernen und Rückgängig (U19, infrastructure/24)', () => {
  it('entfernt aus der Liste und bietet Rückgängig, bis der Timer abläuft', async () => {
    const { actions, services, timers } = setup()
    await actions.forget(environment, 2)
    expect(services.forget).toHaveBeenCalledWith(environment.path)
    expect(actions.forgotten.value).toEqual(environment)
    expect(timers[0]!.ms).toBe(UNDO_MS)
    timers[0]!.run()
    expect(actions.forgotten.value).toBeUndefined()
  })

  it('ersetzt den Timer beim nächsten Entfernen und bricht ihn beim Abbau ab', async () => {
    const { actions, timers } = setup()
    await actions.forget(environment, 0)
    await actions.forget({ ...environment, path: '/b' }, 0)
    expect(timers.map(({ cancelled }) => cancelled)).toEqual([true, false])
    actions.dispose()
    expect(timers[1]!.cancelled).toBe(true)
  })

  it('merkt sich die Stelle für den Fokus nur, wenn er in der Liste war, und gibt sie einmal heraus', async () => {
    const withFocus = setup({ focus: true })
    await withFocus.actions.forget(environment, 3)
    expect(withFocus.actions.takeFocusAfterForget()).toBe(3)
    expect(withFocus.actions.takeFocusAfterForget()).toBeUndefined()
    const withoutFocus = setup()
    await withoutFocus.actions.forget(environment, 3)
    expect(withoutFocus.actions.takeFocusAfterForget()).toBeUndefined()
  })

  it('meldet ein gescheitertes Entfernen und behält nichts für Rückgängig', async () => {
    const { actions, services } = setup({ focus: true })
    services.forget.mockRejectedValueOnce(new Error('weg'))
    await actions.forget(environment, 1)
    expect(actions.actionFailure.value?.action).toBe('forgetFailed')
    expect(actions.forgotten.value).toBeUndefined()
    expect(actions.takeFocusAfterForget()).toBeUndefined()
  })

  it('stellt den entfernten Eintrag wieder her, bricht den Timer ab und meldet ein Scheitern', async () => {
    const { actions, services, timers } = setup()
    await actions.undoForget()
    expect(services.restore).not.toHaveBeenCalled()
    await actions.forget(environment, 0)
    services.restore.mockRejectedValueOnce(new Error('weg'))
    await actions.undoForget()
    expect(services.restore).toHaveBeenCalledWith(environment.path)
    expect(timers[0]!.cancelled).toBe(true)
    expect(actions.forgotten.value).toBeUndefined()
    expect(actions.actionFailure.value?.action).toBe('restoreFailed')
  })
})
