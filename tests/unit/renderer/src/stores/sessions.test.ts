/** Der Sessions-Store folgt der Liste mit ihrem Zähler (architecture/82). */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { session } from '../../../builders'
import { fakeApi } from '../../../api-module'
import { native } from '@src/shared/contract/native'
import { sid } from '@tests/fakes/session-id'
import { de as messages } from '@src/shared/i18n/de'

beforeEach(() => {
  setActivePinia(createPinia())
  useEnvironmentStore().environment = { name: 'a', path: '/a' }
})

it('zeigt das erste Terminal sofort, nimmt spätere Chats auf und unterscheidet Ausfall, Fehlen und Löschung', async () => {
  const api = fakeApi()
  const row = session({ id: 's', status: 'running', location: 'background' })
  api.native.overview.mockReturnValue(new Promise(() => {}))
  api.sessions.list.mockResolvedValue({ revision: 1, sessions: [row] })
  const store = useSessionsStore()
  const scope = effectScope()
  scope.run(() => {
    store.follow()
    store.follow()
  })
  await flushPromises()
  expect(store.sessions).toEqual([row])
  expect(store.loadingLists).toBe(true)
  expect(api.sessions.list).toHaveBeenCalledOnce()
  api.emit('native.overviewChanged', { revision: 2, sessions: [] })
  expect(store.loadingLists).toBe(false)
  api.emit('sessions.changed', { revision: 2, sessions: [], unavailable: true })
  expect(store.availability(row.id)).toBe('unavailable')
  expect(store.statusFallback(row.id)).toBe('Unbekannt')
  expect(store.sessions?.[0]?.status).toBeUndefined()
  expect(store.sessions?.[0]?.location).toBeUndefined()
  api.emit('sessions.changed', { revision: 3, sessions: [] })
  expect(store.availability(row.id)).toBe('missing')
  expect(store.statusFallback(row.id)).toBe('')
  api.emit('sessions.changed', { revision: 4, sessions: [], deleted: [row.id] })
  expect(store.availability(row.id)).toBe('deleted')
  scope.stop()
  api.emit('sessions.changed', { revision: 5, sessions: [row] })
  expect(store.sessions).toEqual([])
})

it('hält eine fehlende Session nicht für gelöscht, solange ein Konto nicht lesbar ist (mehrere-konten/03)', async () => {
  const api = fakeApi()
  const row = session({ id: 's', status: 'free', location: 'background' })
  api.native.overview.mockResolvedValue({ revision: 1, sessions: [] })
  api.sessions.list.mockResolvedValue({ revision: 1, sessions: [row], unreadAccounts: ['claude:x'] })
  const store = useSessionsStore()
  const scope = effectScope()
  scope.run(store.follow)
  await flushPromises()
  expect(store.sessions).toEqual([row])
  expect(store.availability(row.id)).toBe('available')
  expect(store.availability(sid('fehlt'))).toBe('unavailable')
  expect(store.unreadAccounts).toEqual(['claude:x'])
  api.emit('sessions.changed', { revision: 2, sessions: [row] })
  expect(store.unreadAccounts).toEqual([])
  expect(store.availability(sid('fehlt'))).toBe('missing')
  scope.stop()
})

it('behält nach erneutem Anmelden bei kaputter Chatdatei den letzten bekannten Eintrag ohne Zugriffsbeleg', async () => {
  const api = fakeApi()
  const row = session({ id: 'c80d23f9-41e1-46e6-9375-bdf46fff93be', kind: 'native', status: 'free', location: 'app' })
  api.native.overview.mockResolvedValueOnce({ revision: 1, sessions: [row] }).mockRejectedValueOnce(Error('Defekt'))
  api.sessions.list.mockResolvedValue({ revision: 1, sessions: [] })
  const store = useSessionsStore()
  const scope = effectScope()
  scope.run(store.follow)
  await flushPromises()
  scope.stop()
  store.follow()
  await flushPromises()
  expect(store.sessions?.map((item) => item.id)).toEqual([row.id])
  expect(store.availability(row.id)).toBe('unavailable')
  expect(store.failure?.text).toBe('Defekt')
  api.emit('native.overviewChanged', { revision: 3, sessions: [row] })
  expect(store.availability(row.id)).toBe('available')
  expect(store.failure).toBeUndefined()
})

it('verwechselt kollidierende IDs nicht und zeigt nach einem Umgebungswechsel keine früheren Einträge', async () => {
  const api = fakeApi()
  const id = 'c80d23f9-41e1-46e6-9375-bdf46fff93be'
  api.native.overview
    .mockResolvedValueOnce({ revision: 1, sessions: [session({ id, kind: 'native' })] })
    .mockRejectedValueOnce(Error('Defekt'))
  api.sessions.list
    .mockResolvedValueOnce({ revision: 1, sessions: [session({ id }), session({ id: 'vorher' })] })
    .mockRejectedValueOnce(Error('CLI'))
  const store = useSessionsStore()
  const scope = effectScope()
  scope.run(store.follow)
  await flushPromises()
  expect(store.sessions?.map((row) => row.id)).toEqual(['vorher'])
  scope.stop()
  useEnvironmentStore().environment = { name: 'b', path: '/b' }
  store.follow()
  expect(store.sessions).toBeUndefined()
  await flushPromises()
  expect(store.sessions).toBeUndefined()
})

describe('Zähler der Sessions-Liste (architecture/82)', () => {
  it('ein Stand mit älterer revision, der nach einem neueren ankommt, ändert nichts', async () => {
    fakeApi().sessions.list.mockResolvedValue({ revision: 1, sessions: [session({ id: 'antwort' })] })
    const store = useSessionsStore()
    store.follow()
    await flushPromises()
    expect(store.sessions?.map(({ id }) => id)).toEqual(['antwort'])

    fakeApi().emit('sessions.changed', { revision: 3, sessions: [session({ id: 'neu' })] })
    fakeApi().emit('sessions.changed', { revision: 2, sessions: [session({ id: 'alt' })] })

    expect(store.sessions?.map(({ id }) => id)).toEqual(['neu'])
  })
})

// Früher Teil der E2E-Fälle in 02-umgebung-und-sessions (testing/44): Raster und „Daneben öffnen“ (EnvironmentView.vue) nehmen `inRaster`.
describe('Raster, Beendet und Archiv', () => {
  it('das Raster hat weder beendete noch archivierte Sessions, die wartende vorn; Beendet nur nicht archivierte', () => {
    const store = useSessionsStore()
    store.sessions = [
      session({ id: 'laeuft', status: 'running', location: 'background' }),
      session({ id: 'wartet', status: 'needs-you', location: 'terminal' }),
      session({ id: 'beendet', status: 'ended', location: 'nowhere', lastActivity: 1 }),
      // Beendet, aber noch angehängt: steht im Raster, nicht unter „Beendet“.
      session({ id: 'angehaengt', status: 'ended', location: 'app' }),
      session({ id: 'archiviert', status: 'ended', location: 'nowhere', archived: true })
    ]
    expect(store.inRaster?.map(({ id }) => id)).toEqual(['wartet', 'laeuft', 'angehaengt'])
    expect(store.ended?.map(({ id }) => id)).toEqual(['beendet'])
    expect(store.archived?.map(({ id }) => id)).toEqual(['archiviert'])
  })
})

it('zeigt native Sessions auch bei ausgefallener Terminal-Liste und behält beide Arten bei Erholung', async () => {
  const api = fakeApi()
  const item = session({ id: 'c80d23f9-41e1-46e6-9375-bdf46fff93be', kind: 'native', status: 'free', location: 'app' })
  api.native.overview.mockResolvedValue({ revision: 1, sessions: [item] })
  api.sessions.list.mockRejectedValue(new Error('CLI'))
  const store = useSessionsStore()
  store.follow()
  await flushPromises()
  expect(store.inRaster).toEqual([item])
  api.emit('sessions.changed', { revision: 2, sessions: [session({ id: 'alt' })] })
  expect(store.sessions?.map((row) => row.id)).toEqual([item.id, 'alt'])
})

// native-agent-sessions/81: Archivieren und Wiederherstellen gehen je nach Art an ihre Route.
describe('Archiv je Art', () => {
  const nativeId = sid('c80d23f9-41e1-46e6-9375-bdf46fff93be')
  it('schickt eine Agenten-Session an das native Archiv, eine Terminal-Session an das Agent SDK', async () => {
    const api = fakeApi()
    const shelved: string[] = []
    api.answer(native.archive, (id) => (shelved.push(`archive ${id}`), { value: true }))
    api.answer(native.unarchive, (id) => (shelved.push(`unarchive ${id}`), { value: true }))
    api.sessions.archive.mockResolvedValue({ ok: true })
    const store = useSessionsStore()
    store.sessions = [
      session({ id: nativeId, kind: 'native', status: 'ended', location: 'nowhere' }),
      session({ id: 't' })
    ]
    expect(await store.archive(nativeId)).toEqual({ ok: true })
    expect(await store.unarchive(nativeId)).toEqual({ ok: true })
    expect(await store.archive(sid('t'))).toEqual({ ok: true })
    expect(shelved).toEqual([`archive ${nativeId}`, `unarchive ${nativeId}`])
    expect(api.sessions.archive).toHaveBeenCalledExactlyOnceWith('t')
  })
  it.each([
    ['busy', 'busy', messages.nativeChat.nativeManagement.archiveBusy],
    ['gone', 'gone', messages.nativeChat.nativeManagement.archiveGone],
    ['storage', 'unexpected', messages.nativeChat.nativeManagement.failed]
  ] as const)('übersetzt den Grund %s in eine lesbare Meldung', async (reason, kind, message) => {
    fakeApi().answer(native.archive, () => ({ reason }))
    const store = useSessionsStore()
    store.sessions = [session({ id: nativeId, kind: 'native', status: 'ended', location: 'nowhere' })]
    expect(await store.archive(nativeId)).toEqual({ ok: false, failure: { kind, message } })
  })
})
