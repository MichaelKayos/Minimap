import { jsonWindowProfile } from '@src/main/adapters/app-data/window-profile'
import { it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { parse } from 'valibot'
import {
  allowClose,
  confirmHistory,
  nativeHistoryGuard,
  nativeOccupancy,
  nativePreview
} from '@src/main/app/native-lifecycle'
import { createGuests } from '@src/main/app/guest-parts'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { nativeSessionId } from '@src/shared/sessions/native-values'
import { fakeBrowserHost } from '@tests/fakes/browser-host'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { fakePtyPort } from '@tests/fakes/pty'
import { memoryFiles } from '@tests/fakes/memory-files'
import { nativeFoldersOf } from '@src/main/ipc/plugins/git/service'
import { session } from '../../builders'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'

const page = (id: number): Page => ({
  ...fakePage(id),
  isClosed: () => false,
  isCrashed: () => false,
  isLoading: () => false,
  send: vi.fn()
})
const environment = { path: absolutePath('/repo'), name: 'Repo' }
it('prüft vor und nach der Zustimmung auch Terminal-Sessions im Unterordner', async () => {
  const root = environment.path
  const child = session({ cwd: '/repo/src', location: 'app', status: 'running' })
  const rows = [child]
  const terminals = { isStartingIn: vi.fn(() => false), isResuming: () => false, isStopping: vi.fn(() => false) }
  const folders = nativeFoldersOf(
    'posix',
    { linkedFolders: async () => ['/other'], reserveShellFolder: () => ({ dispose: vi.fn() }) },
    { realPath: async (path) => path, directoryId: async (path) => path },
    nativeOccupancy('posix', () => ({ environmentSessions: async () => rows }), terminals)
  )
  expect(await folders.list(root)).toMatchObject({ value: [{ busy: true }, { busy: false }] })
  terminals.isStopping.mockReturnValueOnce(true)
  expect(await folders.claimWriter(root, root, { kind: 'direct', attended: true })).toEqual({ reason: 'busy' })
  expect(await folders.claimWriter(root, root, { kind: 'workflow' })).toEqual({ reason: 'busy' })
  const shared = await folders.claimWriter(root, root, { kind: 'direct', attended: true })
  expect(shared).toHaveProperty('value')
  if ('value' in shared) shared.value.dispose()
  const target = await folders.claimWriter(root, root, { kind: 'workflow', reuse: child.id })
  expect(target).toHaveProperty('value')
  if ('value' in target) target.value.dispose()
  terminals.isStartingIn.mockReturnValueOnce(true)
  expect(await folders.claimWriter(root, root, { kind: 'direct', attended: true })).toEqual({ reason: 'busy' })
  expect(await folders.claimWriter(root, root, { kind: 'terminal', attended: true })).toHaveProperty('value')
})
function historySetup() {
  const message = vi.fn().mockResolvedValueOnce(1).mockResolvedValue(0)
  const native = { stop: vi.fn(async () => {}), flushHistory: () => false, historyRevision: vi.fn(() => '1') }
  const windows = { focusedPage: () => null, pages: vi.fn(() => [page(1)]) }
  const guard = nativeHistoryGuard(native, windows, { message })
  const close = (closing = true) => guard.closing(page(1), environment.path, closing)
  const quit = () => guard.ask(Promise.resolve(true))
  const immediatelyQuit = () => {
    let result: Promise<boolean> | undefined
    guard.lastWindowClosed(() => {
      result = quit()
    })
    return result
  }
  return { native, message, windows, guard, close, quit, immediatelyQuit }
}

it('fragt beim sofortigen Beenden nach dem letzten Fenster nicht erneut nach derselben Antwort', async () => {
  const { close, immediatelyQuit, quit, message } = historySetup()
  expect(await close()).toBe(true)
  expect(await immediatelyQuit()).toBe(true)
  expect(message).toHaveBeenCalledOnce()
  expect(await quit()).toBe(false)
  expect(message).toHaveBeenCalledTimes(2)
})

it('fragt nach einer weiteren Änderung beim Stoppen erneut', async () => {
  const { native, close, immediatelyQuit, message } = historySetup()
  expect(await close()).toBe(true)
  native.stop.mockImplementation(async () => {
    native.historyRevision.mockReturnValue('2')
  })
  expect(await immediatelyQuit()).toBe(false)
  expect(message).toHaveBeenCalledTimes(2)
})

it('hält das Fenster bei einer weiteren Änderung während der Rückfrage offen', async () => {
  const { native, close } = historySetup()
  native.historyRevision.mockReturnValueOnce('1').mockReturnValue('2')
  expect(await close()).toBe(false)
})

it('übernimmt beim späteren Beenden aus dem Hintergrund keine Entscheidung', async () => {
  const { close, guard, quit } = historySetup()
  expect(await close()).toBe(true)
  guard.lastWindowClosed()
  expect(await quit()).toBe(false)
})

it('verbraucht die Zustimmung auch bei abgebrochener Rückfrage zum Beenden', async () => {
  const { close, guard, quit, native } = historySetup()
  expect(await close()).toBe(true)
  guard.lastWindowClosed(() => {
    void guard.ask(Promise.resolve(false))
  })
  expect(await quit()).toBe(false)
  expect(native.stop).toHaveBeenCalledOnce()
})

it('fragt erneut, wenn auch in einem anderen Ordner Antworten ungesichert sind', async () => {
  const { close, immediatelyQuit, native } = historySetup()
  expect(await close()).toBe(true)
  native.historyRevision.mockReturnValue('1,2')
  expect(await immediatelyQuit()).toBe(false)
})

it('übernimmt weder die Zustimmung zum Wechsel noch die eines früher geschlossenen Fensters', async () => {
  const swap = historySetup()
  expect(await swap.close(false)).toBe(true)
  expect(await swap.immediatelyQuit()).toBe(false)
  const two = historySetup()
  two.windows.pages.mockReturnValue([page(1), page(2)])
  expect(await two.close()).toBe(true)
  expect(await two.immediatelyQuit()).toBe(false)
})
it('fragt nur beim Verlust ungesicherter Antworten und bleibt bei Abbruch offen', async () => {
  const message = vi.fn().mockResolvedValueOnce(0).mockResolvedValueOnce(1)
  expect(await confirmHistory(null, { message }, true)).toBe(true)
  expect(message).not.toHaveBeenCalled()
  expect(await confirmHistory(null, { message }, false)).toBe(false)
  expect(message).toHaveBeenCalledWith(null, expect.objectContaining({ cancelId: 0, defaultId: 0 }))
  expect(await confirmHistory(null, { message }, false)).toBe(true)
})
it('prüft beim Beenden die erst während des Stopps eingetroffene Antwort', async () => {
  let saved = true
  const native = {
    stop: async () => {
      saved = false
    },
    flushHistory: () => saved,
    historyRevision: () => '1'
  }
  const message = vi.fn().mockResolvedValue(0)
  const guard = nativeHistoryGuard(native, { focusedPage: () => null, pages: () => [] }, { message })
  expect(await guard.ask(Promise.resolve(true))).toBe(false)
  expect(message).toHaveBeenCalledOnce()
})
function setup(ids: number[], confirmSave?: () => Promise<boolean>) {
  const root = environment.path
  const windows = {
    environmentOf: () => environment,
    environmentPages: () => ids.map((id) => ({ page: page(id), environment }))
  }
  const native = { runningCount: vi.fn(() => 1), stop: vi.fn(async () => {}) }
  const ask = vi.fn(async () => true)
  return { root, ask, native, run: () => allowClose(page(1), windows, native, 0, ask, confirmSave) }
}

it('lässt das letzte Fenster bei ungesichertem Abschluss nach dem Stopp offen', async () => {
  const check = vi.fn(async () => false)
  const { run, native } = setup([1], check)
  const permission = await run()
  expect(check).not.toHaveBeenCalled()
  if (typeof permission !== 'object') throw Error('Stopp fehlt')
  expect(await permission.stop()).toBe(false)
  expect(native.stop).toHaveBeenCalledBefore(check)
  native.runningCount.mockReturnValue(0)
  expect(await run()).toBe(false)
})

it('lässt beim Schließen eines von zwei Fenstern den Auftrag weiterlaufen', async () => {
  const { run, ask, native } = setup([1, 2])
  expect(await run()).toBe(true)
  expect(ask).not.toHaveBeenCalled()
  expect(native.stop).not.toHaveBeenCalled()
})

it('beendet nur nach Bestätigung im letzten Fenster die Aufträge der eigenen Umgebung', async () => {
  const { run, ask, native, root } = setup([1])
  ask.mockResolvedValueOnce(false)
  expect(await run()).toBe(false)
  expect(native.stop).not.toHaveBeenCalled()
  const permission = await run()
  expect(permission).toBeTypeOf('object')
  expect(native.stop).not.toHaveBeenCalled()
  if (typeof permission === 'object') await permission.stop()
  expect(native.stop).toHaveBeenCalledExactlyOnceWith(root)
})

it('prüft vor dem Stopp erneut, ob inzwischen ein weiteres Fenster geöffnet wurde', async () => {
  const ids = [1]
  const { run, native } = setup(ids)
  const permission = await run()
  ids.push(2)
  if (typeof permission === 'object') await permission.stop()
  expect(native.stop).not.toHaveBeenCalled()
})

it('zeigt die Chat-Vorschau auf den Gästen des Kerns ohne Anmeldung des Studios (erweiterungen/30)', async () => {
  const root = environment.path
  const sessionId = parse(nativeSessionId, '027b2e9a-bffc-4d8c-89e2-10665685212b')
  const source = { kind: 'url', origin: 'http://localhost:5173', route: '/' } as const
  const rect = { x: 0, y: 0, width: 500, height: 400 }
  const host = fakeBrowserHost()
  const appData = {
    removeHistoryVersion: vi.fn(),
    read: vi.fn(() => ({ ok: true, value: undefined }) as const),
    setKey: vi.fn(() => ({ ok: true }) as const),
    update: vi.fn(() => ({ ok: true }) as const)
  }
  const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }
  const { scopeOf } = createConnectionScopes(vi.fn())
  const parts = {
    files: memoryFiles({}),
    platform: { id: 'linux' as const, shellTerminal: () => ({ file: 'sh', name: 'sh', args: [], env: {} }) },
    watcher: fakeFileWatcher(),
    browserHost: () => host
  }
  const tabStore = jsonWindowProfile(appData, log).tabs
  const guests = createGuests({ parts, watcher: parts.watcher, log, tabStore, scopeOf })
  const claim = vi.fn(async () => ({ value: { path: root, key: 'folder', dispose: vi.fn() } }))
  const folders = { claim, list: vi.fn(), claimWriter: vi.fn() }
  const preview = nativePreview(parts, tabStore, scopeOf, log, fakePtyPort().port, folders, guests)
  const owner = page(1)
  const run = (action: Parameters<typeof preview.request>[2]['action']) =>
    preview.request(owner, { environment: root, cwd: root }, { sessionId, action }, () => true)
  await run({ kind: 'allow', origin: source.origin })
  const tab = { tabId: 't1', source, check: true, prototypeId: sessionId }
  expect(await preview.studio.openTab(owner, tab)).toEqual({ documentEpoch: 1 })
  preview.studio.place(owner, 't1', { generation: 1, rect })
  const info = await preview.studio.capture(owner, root, { tabId: 't1', documentEpoch: 1, rect })
  if ('reason' in info) throw Error(info.reason)
  const image = await run({ kind: 'capture', captureId: info.captureId, epoch: 1, tabId: 't1' })
  expect(image).toMatchObject({ value: { image: expect.any(Uint8Array) } })
  // Ohne Studio bleiben Studio-Tabs zu.
  expect(await preview.studio.openTab(owner, { tabId: 's1', source })).toEqual({ reason: 'blocked-origin' })
  preview.dispose()
  guests.dispose()
})
