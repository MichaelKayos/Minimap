// „Sessions starten“ als eigenes Recht je Gerät (remote-control/10), geprüft am Server mit gültigem Zugang.
import { createHash } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import type { RemoteChat, RemoteStarts } from '@src/main/ports/remote-control'
import { pairing } from '@src/main/adapters/remote-control/identity'
import { fakeRemoteChat } from '@tests/fakes/remote-chat'
import { pairedDevice } from './paired-device'

const cleanups: (() => unknown)[] = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
})

const project = crypto.randomUUID()
const order = () => ({
  request: crypto.randomUUID(),
  project,
  provider: 'claude',
  model: 'm',
  effort: null,
  profile: 'approval',
  folder: 'main',
  prompt: 'Baue den Export'
})
function computer(part: Partial<RemoteStarts> = {}) {
  const starts = {
    projects: vi.fn(() => [{ id: project, name: 'A' }]),
    offer: vi.fn<RemoteStarts['offer']>(async (id) => (id === project ? { worktree: true, providers: [] } : undefined)),
    start: vi.fn<RemoteStarts['start']>(async () => ({ reason: 'busy' as const })),
    ...part
  }
  let changed = () => {}
  const act = vi.fn<RemoteChat['act']>(async (_action, authorized) =>
    authorized() ? { value: true } : { reason: 'gone' }
  )
  const view = { sequence: 1, status: 'running' as const, writable: true, runId: 'r', continueIn: project }
  const chat = fakeRemoteChat({
    id: 'profil',
    read: async () => view,
    act,
    starts,
    watch: (_id, listener) => {
      changed = listener
      return { dispose: () => {} }
    }
  })
  return { chat, starts, act, changed: () => changed() }
}

it('behält Geräte aus einer Datei im bisherigen Format gekoppelt, ohne ihnen das neue Recht zu geben', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'minimap-format-'))
  cleanups.push(() => rm(folder, { recursive: true, force: true }))
  const digest = (value: string) => createHash('sha256').update(value).digest('hex')
  const until = Date.now() + 86400_000
  const old = ['eins', 'zwei'].map((token, index) => ({
    id: crypto.randomUUID(),
    name: 'iPhone',
    control: index === 1,
    hash: digest(token),
    until
  }))
  await writeFile(join(folder, digest('profil') + '.json'), JSON.stringify(old))
  const devices = await pairing(folder, 'profil')
  expect(devices.allows('eins') && devices.allows('zwei')).toBe(true)
  expect(devices.devices().map(({ control, start }) => ({ control, start }))).toEqual([
    { control: false, start: false },
    { control: true, start: false }
  ])
  await devices.manage(old[0]!.id, { start: true })
  const again = await pairing(folder, 'profil')
  expect([again.starts('eins'), again.controls('eins'), again.starts('zwei')]).toEqual([true, false, false])
})

it('lehnt ohne das Recht Projekte, Angebot und Start ab, auch mit allen anderen Rechten', async () => {
  const { chat, starts } = computer()
  const phone = await pairedDevice(chat, cleanups, { control: true })
  expect(phone.devices.devices()[0]).toMatchObject({ start: false })
  for (const path of ['/projects', '/offer/' + project]) expect((await phone.call(path)).status).toBe(403)
  expect((await phone.call('/start', order())).status).toBe(403)
  await phone.grant({ start: true })
  expect(JSON.parse((await phone.call('/projects')).data)).toEqual([{ id: project, name: 'A' }])
  expect((await phone.call('/offer/' + project)).status).toBe(200)
  expect((await phone.call('/offer/fremd')).status).toBe(404)
  expect(await phone.call('/start', order())).toEqual({ status: 200, data: '{"reason":"busy"}' })
  const seen = async () => JSON.parse((await phone.call('/chat/' + crypto.randomUUID())).data)
  expect(await seen()).toMatchObject({ continueIn: project })
  await phone.grant({ start: false })
  expect(await seen()).not.toHaveProperty('continueIn')
  expect((await phone.call('/start', order())).status).toBe(403)
  expect(starts.start).toHaveBeenCalledOnce()
})

it('erlaubt „Alles erlauben“ beim Start und im Chat nur mit dem Recht für Freigaben', async () => {
  const profiles = ['read-only', 'ask-first', 'allow-all'] as const
  const offer = {
    worktree: true,
    providers: [{ id: 'claude', state: 'ready' as const, models: [], profiles: [...profiles] }]
  }
  // Wie der echte Start: Er fragt unmittelbar vor dem Auftrag nach dem Recht.
  const start = vi.fn<RemoteStarts['start']>(async (_input, authorized) => ({
    reason: authorized() ? 'busy' : 'right'
  }))
  const { chat, act } = computer({ offer: async () => offer, start })
  const phone = await pairedDevice(chat, cleanups, { start: true })
  const offered = async () => JSON.parse((await phone.call('/offer/' + project)).data).providers[0].profiles
  const begin = async () => (await phone.call('/start', { ...order(), profile: 'allow-all' })).data
  const allow = { id: crypto.randomUUID(), sequence: 1, decision: 'allow-all', on: true }
  expect(await offered()).toEqual(['read-only', 'ask-first'])
  expect(await begin()).toBe('{"reason":"right"}')
  expect((await phone.call('/action', allow)).status).toBe(403)
  expect(act).not.toHaveBeenCalled()
  await phone.grant({ control: true })
  expect(await offered()).toEqual(profiles)
  expect(await begin()).toBe('{"reason":"busy"}')
  expect((await phone.call('/action', allow)).status).toBe(204)
})

it.each([
  ['eine andere Berechtigung', { profile: 'workspace' }],
  ['Ohne Rückfragen', { profile: 'full' }],
  ['Shell-Befehle', { shell: true }],
  ['einen Pfad als Ordner', { folder: '/etc' }],
  ['einen leeren Auftrag', { prompt: '  ' }],
  ['einen zu langen Auftrag', { prompt: 'a'.repeat(4001) }],
  ['einen Verlaufstext vom Handy', { source: { session: project, parts: {}, text: 'a' } }],
  ['einen Aufruf ohne Kennung', { request: undefined }]
])('nimmt %s nicht an', async (_name, part) => {
  const { chat, starts } = computer()
  const phone = await pairedDevice(chat, cleanups, { control: true, start: true })
  expect((await phone.call('/start', { ...order(), ...part })).status).toBe(400)
  expect(starts.start).not.toHaveBeenCalled()
})

it('nimmt das Recht während eines laufenden Starts und am offenen Strom sofort weg', async () => {
  let authorized = () => true
  let finish = () => {}
  const start = vi.fn<RemoteStarts['start']>((_input, check) => {
    authorized = check
    return new Promise((resolve) => (finish = () => resolve({ reason: 'right', worktree: 'minimap/a' })))
  })
  const { chat, changed } = computer({ start })
  const phone = await pairedDevice(chat, cleanups, { start: true })
  const stream = await phone.follow()
  expect(stream.headers).toMatchObject({ 'x-minimap-start': 'true', 'x-minimap-control': 'false' })
  const answer = phone.call('/start', order())
  await expect.poll(() => start.mock.calls.length).toBe(1)
  expect(authorized()).toBe(true)
  await phone.grant({ start: false })
  expect(authorized()).toBe(false)
  changed()
  await stream.ended
  finish()
  // Der Hinweis auf den Worktree kommt noch an.
  expect(JSON.parse((await answer).data)).toEqual({ reason: 'right', worktree: 'minimap/a' })
})

it('beendet den offenen Strom sofort, wenn ein Recht wechselt oder das Gerät entfernt wird', async () => {
  const phone = await pairedDevice(computer({}).chat, cleanups)
  const before = await phone.follow()
  await phone.grant({ start: true })
  await before.ended
  const after = await phone.follow()
  await phone.devices.forget()
  await after.ended
}, 3000)

it('sagt nach kurzer Zeit, dass ein Start noch läuft, statt die Verbindung ablaufen zu lassen', async () => {
  let finish = () => {}
  const work = new Promise<{ reason: 'setup' }>((resolve) => (finish = () => resolve({ reason: 'setup' })))
  const start = vi.fn<RemoteStarts['start']>(() => work)
  const phone = await pairedDevice(computer({ start }).chat, cleanups, { start: true }, 1)
  const input = order()
  expect((await phone.call('/start', input)).status).toBe(202)
  finish()
  expect(JSON.parse((await phone.call('/start', input)).data)).toEqual({ reason: 'setup' })
})

it('erlaubt Unterbrechen mit einem der beiden Rechte und nennt den Lauf nur dann', async () => {
  const { chat, act } = computer()
  const phone = await pairedDevice(chat, cleanups)
  const id = crypto.randomUUID()
  const stop = { id, sequence: 1, decision: 'interrupt', runId: 'r' }
  const key = { id, sequence: 1, decision: 'key', key: 'up' }
  const seen = async () => JSON.parse((await phone.call('/chat/' + id)).data)
  expect(await seen()).not.toHaveProperty('runId')
  expect((await phone.call('/action', stop)).status).toBe(403)
  await phone.grant({ start: true })
  expect(await seen()).toMatchObject({ runId: 'r', control: false })
  expect((await phone.call('/action', stop)).status).toBe(204)
  expect((await phone.call('/action', key)).status).toBe(403)
  await phone.grant({ start: false, control: true })
  expect((await phone.call('/action', stop)).status).toBe(204)
  expect(act).toHaveBeenCalledTimes(2)
})

it('lässt jedes gekoppelte Gerät wartende Nachrichten zurücknehmen und fortsetzen', async () => {
  const { chat, act } = computer()
  const phone = await pairedDevice(chat, cleanups)
  const target = { id: crypto.randomUUID(), sequence: 1 }
  const withdraw = { ...target, decision: 'withdraw', message: crypto.randomUUID() }
  expect((await phone.call('/action', withdraw)).status).toBe(204)
  expect((await phone.call('/action', { ...target, decision: 'go-on' })).status).toBe(204)
  expect((await phone.call('/action', { ...withdraw, message: 'm' })).status).toBe(400)
  expect(act).toHaveBeenCalledTimes(2)
})

it('nennt Ziel und Ergebnis eines Draft-PRs nur Geräten mit dem Recht (remote-control/22)', async () => {
  const id = crypto.randomUUID()
  const target = { repository: 'example/buchungen', isPublic: true }
  const publish = vi.fn<RemoteChat['ideas']['publish']>(async () => ({ number: 12 }))
  const chat = fakeRemoteChat({ ideas: { place: async () => target, publish } })
  const phone = await pairedDevice(chat, cleanups, { control: true })
  const input = { request: crypto.randomUUID(), id, ...target }
  expect((await phone.call('/place/' + id)).status).toBe(403)
  expect((await phone.call('/publish', input)).status).toBe(403)
  expect(publish).not.toHaveBeenCalled()
  await phone.grant({ start: true })
  expect(JSON.parse((await phone.call('/place/' + id)).data)).toEqual(target)
  expect((await phone.call('/publish', { ...input, repository: '../x' })).status).toBe(400)
  expect(JSON.parse((await phone.call('/publish', input)).data)).toEqual({ number: 12 })
})
