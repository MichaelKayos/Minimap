import { it, expect, vi } from 'vitest'
import { parse } from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { nativeSessionId } from '@src/shared/sessions/native-values'
import { createSourceResolver, previewGuests } from '@src/main/browser'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { fakePage } from '@tests/fakes/connection'
import { fakeCaptureStore } from '@tests/fakes/capture-store'
import { fakeBrowserHost } from '@tests/fakes/browser-host'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'

it('teilt Host und Tab-IDs zwischen Studio und Chat, trennt jedoch Freigaben und Bildablagen', async () => {
  const root = absolutePath('/test')
  const sessionId = parse(nativeSessionId, '027b2e9a-bffc-4d8c-89e2-10665685212b')
  const page = fakePage(1)
  const host = fakeBrowserHost()
  const captureStore = fakeCaptureStore()
  const studioSource = { kind: 'url', origin: 'http://localhost:3000', route: '/' } as const
  const source = { ...studioSource, origin: 'http://localhost:4000' }
  const browserHost = vi.fn(() => host)
  const resolve = createSourceResolver({
    environmentOf: () => root,
    registeredOrigin: async (_, origin) => (origin === studioSource.origin ? {} : undefined),
    fileRoot: async () => root
  })
  const guests = previewGuests({
    browserHost,
    registered: { captureStore, resolve },
    watcher: fakeFileWatcher(),
    log: { error: vi.fn() },
    scopeOf: createConnectionScopes(vi.fn()).scopeOf,
    appData: {
      read: vi.fn(),
      inspect: vi.fn(),
      removeHistoryVersion: vi.fn(),
      readChecked: vi.fn(),
      setKey: vi.fn(),
      update: vi.fn()
    }
  })
  const { studio } = guests
  const chat = { tabId: 'chat', source, prototypeId: sessionId, check: true, chat: true }
  expect(await studio.openTab(page, chat)).toHaveProperty('reason')
  guests.allow(page, sessionId, root, source.origin, () => true)
  expect(await studio.openTab(page, { ...chat, chat: false })).toHaveProperty('reason')
  expect(await studio.openTab(page, chat)).toHaveProperty('documentEpoch')
  const tab = { source: studioSource, tabId: 'studio', prototypeId: 'pr-1' }
  expect(await studio.openTab(page, { ...tab, tabId: 'chat' })).toHaveProperty('reason')
  expect(await studio.openTab(page, tab)).toHaveProperty('documentEpoch')
  expect(browserHost).toHaveBeenCalledOnce()
  const rect = { x: 0, y: 0, width: 300, height: 200 }
  for (const tabId of ['chat', 'studio']) {
    studio.place(page, tabId, { generation: 1, rect })
    const image = await studio.capture(page, root, { tabId, documentEpoch: 1, rect })
    expect(image).toHaveProperty('captureId')
  }
  expect(captureStore.saved(root)).toHaveLength(1)
  expect(guests.isChat('chat')).toBe(true)
  expect(guests.isChat('studio')).toBe(false)
  guests.release(page, sessionId)
  expect(studio.tabKind('studio')).toBe('studio')
  expect(studio.tabKind('chat')).toBeUndefined()
  expect(await studio.navigate(page, 'studio', { kind: 'reload' })).toHaveProperty('documentEpoch')
  guests.dispose()
})
