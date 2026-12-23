import { jsonWindowProfile } from '@src/main/adapters/app-data/window-profile'
import { describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { nativeSessionId } from '@src/shared/sessions/native-values'
import { createSourceResolver, previewGuests } from '@src/main/chat-preview'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { fakePage } from '@tests/fakes/connection'
import { fakeCaptureStore } from '@tests/fakes/capture-store'
import { fakeBrowserHost } from '@tests/fakes/browser-host'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'

const root = absolutePath('/test')
const sessionId = parse(nativeSessionId, '027b2e9a-bffc-4d8c-89e2-10665685212b')
const studioSource = { kind: 'url', origin: 'http://localhost:3000', route: '/' } as const
const chatSource = { ...studioSource, origin: 'http://localhost:4000' }
const rect = { x: 0, y: 0, width: 300, height: 200 }
const stored = { tabs: [{ source: studioSource, viewport: { preset: 'fit' as const } }], active: 0, draft: null }

/** Die Gäste des Kerns ohne Studio (erweiterungen/30). */
function setup() {
  const page = fakePage(1)
  const host = fakeBrowserHost()
  const captureStore = fakeCaptureStore()
  const update = vi.fn((_file: string, change: (current: unknown) => unknown) => void change(undefined))
  const read = vi.fn(() => ({ [root]: stored }))
  const appData = {
    read,
    inspect: vi.fn(),
    removeHistoryVersion: vi.fn(),
    readChecked: vi.fn(),
    setKey: vi.fn(),
    update
  }
  const log = { error: vi.fn() }
  const guests = previewGuests({
    browserHost: () => host,
    watcher: fakeFileWatcher(),
    log,
    scopeOf: createConnectionScopes(vi.fn()).scopeOf,
    tabStore: jsonWindowProfile(appData, log).tabs
  })
  const resolve = createSourceResolver({
    environmentOf: () => root,
    registeredOrigin: async (_, origin) => (origin === studioSource.origin ? {} : undefined),
    fileRoot: async () => root
  })
  const studioTab = { tabId: 'studio', source: studioSource, prototypeId: 'pr-1' }
  const chatTab = { tabId: 'chat', source: chatSource, prototypeId: sessionId, check: true, chat: true }
  return { page, host, captureStore, update, guests, resolve, studioTab, chatTab }
}

describe('Gäste des Kerns (erweiterungen/30)', () => {
  it('öffnen ohne Anmeldung des Studios Chat-Tabs und nehmen auf, Studio-Tabs nicht', async () => {
    const { page, host, guests, studioTab, chatTab, update } = setup()
    const { studio } = guests
    expect(await studio.openTab(page, studioTab)).toEqual({ reason: 'blocked-origin' })
    guests.allow(page, sessionId, root, chatSource.origin, () => true)
    expect(await studio.openTab(page, chatTab)).toHaveProperty('documentEpoch')
    studio.place(page, 'chat', { generation: 1, rect })
    expect(await studio.capture(page, root, { tabId: 'chat', documentEpoch: 1, rect })).toHaveProperty('captureId')
    // Die Tabs des Studios merkt und liest nur ein angemeldetes Studio.
    expect(studio.save(root, stored)).toBe(false)
    expect(update).not.toHaveBeenCalled()
    expect(studio.restore(root).tabs).toEqual([])
    expect(host.tabs().map(({ tabId }) => tabId)).toEqual(['chat'])
    guests.dispose()
  })

  it('öffnen Studio-Tabs erst nach `register`; `dispose` der Anmeldung schließt nur sie', async () => {
    const { page, host, guests, studioTab, chatTab, resolve, captureStore, update } = setup()
    const { studio } = guests
    const registration = guests.register({ resolve, captureStore })
    guests.allow(page, sessionId, root, chatSource.origin, () => true)
    expect(await studio.openTab(page, studioTab)).toHaveProperty('documentEpoch')
    expect(await studio.openTab(page, chatTab)).toHaveProperty('documentEpoch')
    studio.place(page, 'studio', { generation: 1, rect })
    expect(await studio.capture(page, root, { tabId: 'studio', documentEpoch: 1, rect })).toHaveProperty('captureId')
    expect(captureStore.saved(root)).toHaveLength(1)
    expect(studio.save(root, stored)).toBe(true)
    expect(update).toHaveBeenCalledOnce()
    expect(studio.restore(root).tabs).toHaveLength(1)

    registration.dispose()
    await vi.waitFor(() => expect(studio.tabKind('studio')).toBeUndefined())
    expect(studio.tabKind('chat')).toBe('chat')
    expect(host.tabs().map(({ tabId }) => tabId)).toEqual(['chat'])
    expect(await studio.openTab(page, { ...studioTab, tabId: 'again' })).toEqual({ reason: 'blocked-origin' })
    expect(studio.save(root, stored)).toBe(false)
    guests.dispose()
  })

  it('lässt eine abgelöste Anmeldung die neue nicht abmelden', async () => {
    const { page, guests, studioTab, resolve, captureStore } = setup()
    const first = guests.register({ resolve, captureStore })
    guests.register({ resolve, captureStore })
    first.dispose()
    expect(await guests.studio.openTab(page, studioTab)).toHaveProperty('documentEpoch')
    guests.dispose()
  })
})
