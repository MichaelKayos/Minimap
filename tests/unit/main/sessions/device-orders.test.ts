/** Die PTY hat einen eigenen Weg. Hier schreibt das Gerät als Besitzer in eine native Session (agenten-zugriff/61). */
import { savedChats } from '@tests/fakes/native-history'
import { expect, it, vi } from 'vitest'
import { writeClient } from '@src/main/agent-api/device-write-client'
import { absolutePath } from '@src/shared/brands'
import { startNative } from '@src/main/sessions'
import { testSessions } from '@tests/fakes/native-app-data'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { deferred } from '@tests/support/deferred'
import { draftChosen } from '@tests/fakes/saved-draft'
import type { SavedDraft } from '@src/shared/sessions/native-draft'
import { chat, deviceAccess } from './device-chat'

const files = { model: 'm', effort: null, profile: 'approval' as const }

it('beginnt den ersten Auftrag mit Rückfragen, nie mit einem Profil, das von selbst schreibt', async () => {
  const { phone, start } = await chat()
  const shown = (await phone.read())!
  expect(shown.writable).toBe(true)
  expect(await phone.send('Hallo', shown.sequence)).toEqual({ value: true })
  expect(start.mock.calls[0]![0].config).toMatchObject({ profile: 'approval', shell: true })
})

it.each(['read-only', 'approval', 'workspace', 'full'] as const)(
  'übernimmt nach %s nur ein beaufsichtigtes Rechnerprofil',
  async (profile) => {
    const { phone, start, begin, finish, connection } = await chat()
    await begin(profile)
    finish()
    const { sequence } = (await phone.read())!
    const message = { session: 's', sequence, prompt: 'Weiter' }
    expect(await connection.call('sessions.send', { ...message, profile: 'full' })).toHaveProperty(
      'reason',
      'invalid-input'
    )
    expect(await connection.call('sessions.send', message)).toHaveProperty('ok', true)
    expect(start.mock.calls[1]![0].config.profile).toBe(profile === 'approval' ? 'approval' : 'read-only')
  }
)

/** Ein Auftrag am Rechner, der Dateien und Befehle einzeln fragt. */
const withCommands = ({ item, draft }: Pick<Awaited<ReturnType<typeof chat>>, 'item' | 'draft'>) => {
  const input = { ...draft, commandId: crypto.randomUUID(), options: { ...files, shell: true as const } }
  return startNative(item, input, { current: () => true, by: 'interactive' })
}
it.each<[string, NonNullable<SavedDraft['options']>, object]>([
  ['„Nur lesen“', { ...files, profile: 'read-only' }, { profile: 'read-only' }],
  ['„Mit Dateifreigabe“ ohne Befehle', files, { profile: 'approval' }],
  ['wieder dasselbe', { ...files, shell: true }, { profile: 'approval', shell: true }]
])(
  'nach einem Lauf mit Befehlen am Rechner %s gewählt: So beginnt auch der Auftrag vom Handy (545)',
  async (_, options, expected) => {
    const world = await chat()
    const { phone, start, finish, item } = world
    await withCommands(world)
    finish()
    item.entry.draft = draftChosen(options)
    expect(await phone.send('Weiter', (await phone.read())!.sequence)).toEqual({ value: true })
    const { profile, shell } = start.mock.calls[1]![0].config
    expect({ profile, ...(shell && { shell }) }).toEqual(expected)
  }
)

it('„Erst fragen“ im letzten Auftrag, „Arbeitsordner“ nur gewählt: Das Handy arbeitet mit „Erst fragen“ (546)', async () => {
  const world = await chat()
  const { phone, start, finish, item, registry, sessionId } = world
  await withCommands(world)
  finish()
  const draft = draftChosen({ ...files, profile: 'workspace' })
  expect(draft.options?.profile).toBe('read-only')
  expect(registry.saveDraft(item.entry.environment, { sessionId, previous: null, draft })).toEqual({ value: true })
  expect(await phone.send('Weiter', (await phone.read())!.sequence)).toEqual({ value: true })
  expect(start.mock.calls[1]![0].config).toMatchObject({ profile: 'approval', shell: true })
})

it('wählt der Besitzer danach wieder mehr und sendet, gilt das auch am Handy (545)', async () => {
  const world = await chat()
  const { phone, start, finish, item } = world
  await withCommands(world)
  finish()
  item.entry.draft = draftChosen({ ...files, profile: 'read-only' })
  await phone.send('Lies', (await phone.read())!.sequence)
  finish()
  item.entry.draft = draftChosen({ ...files, shell: true })
  await withCommands(world)
  finish()
  await phone.send('Schreib', (await phone.read())!.sequence)
  expect(start.mock.calls.map(([{ config }]) => config.profile)).toEqual([
    'approval',
    'read-only',
    'approval',
    'approval'
  ])
})

it('vor dem ersten Auftrag am Rechner „Nur lesen“ gewählt: So beginnt der erste vom Handy (545)', async () => {
  const { phone, start, item } = await chat()
  item.entry.draft = draftChosen({ ...files, profile: 'read-only' })
  expect(await phone.send('Hallo', (await phone.read())!.sequence)).toEqual({ value: true })
  expect(start.mock.calls[0]![0].config).not.toHaveProperty('shell')
  expect(start.mock.calls[0]![0].config.profile).toBe('read-only')
})

it('„Nur lesen“ gewählt, während die Nachricht vom Handy schon unterwegs ist, zählt noch (545)', async () => {
  const world = await chat()
  const { start, finish, item, draft } = world
  await withCommands(world)
  finish()
  const input = { ...draft, commandId: crypto.randomUUID(), options: { ...files, shell: true as const } }
  item.entry.draft = draftChosen({ ...files, profile: 'read-only' })
  await startNative(
    item,
    { ...input, expectedSequence: item.snapshot.sequence },
    { current: () => true, profileSource: 'device' }
  )
  expect(start.mock.calls[1]![0].config.profile).toBe('read-only')
})

it('mehr Zugriff nur gewählt und noch nicht gesendet weitet am Handy nichts (545)', async () => {
  const { phone, start, begin, finish, item } = await chat()
  await begin('read-only')
  finish()
  item.entry.draft = draftChosen({ ...files, shell: true })
  await phone.send('Weiter', (await phone.read())!.sequence)
  expect(start.mock.calls[1]![0].config.profile).toBe('read-only')
})

it.each(['workspace', 'full'] as const)(
  'weist einen Auftrag im laufenden Profil %s mit und ohne Lenken sofort ab',
  async (profile) => {
    const { phone, provider, begin, finish, start } = await chat()
    await begin(profile)
    const { sequence, writable } = (await phone.read())!
    expect(writable).toBe(false)
    expect(await phone.send('Nein', sequence)).toEqual({ reason: 'unsuited' })
    const steer = vi.fn(async () => ({ value: true as const }))
    provider.steer = steer
    expect(await phone.steer('Nein', sequence)).toEqual({ reason: 'unsuited' })
    expect(await phone.send('Nein', sequence)).toEqual({ reason: 'unsuited' })
    finish()
    expect(start).toHaveBeenCalledTimes(1)
    expect(steer).not.toHaveBeenCalled()
  }
)

it.each(['agent:hans', 'client:git', 'plugin:auto'])(
  'lenkt nicht in einen Lauf von %s: Die Nachricht wartet, bis er endet oder unterbrochen wird',
  async (by) => {
    const { phone, provider, begin, start } = await chat()
    const runId = await begin('read-only', by)
    const steer = vi.fn(async () => ({ value: true as const }))
    provider.steer = steer
    const { sequence, writable } = (await phone.read())!
    expect(writable).toBe(false)
    expect(await phone.steer('Danach', sequence)).toEqual({ value: true })
    expect(steer).not.toHaveBeenCalled()
    expect(start).toHaveBeenCalledOnce()
    const stop = { decision: 'interrupt' as const, id: 's', sequence, runId }
    expect(await phone.act(stop)).toEqual({ value: true })
    expect(await phone.act(stop)).toEqual({ reason: 'changed' })
    await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(2))
    expect(start.mock.calls[1]![0].prompt).toBe('Danach')
  }
)

it('lässt nur ein Gerät gleichzeitig in denselben Lauf lenken', async () => {
  const { phone, second, provider, begin } = await chat()
  await begin()
  const entered = deferred<void>()
  const finish = deferred<void>()
  provider.steer = vi.fn(async () => {
    entered.resolve()
    await finish.promise
    return { value: true as const }
  })
  const { sequence } = (await phone.read())!
  const first = phone.steer('Eins', sequence)
  await entered.promise
  const other = second.steer('Zwei', sequence)
  await new Promise((done) => setTimeout(done, 20))
  expect(provider.steer).toHaveBeenCalledOnce()
  finish.resolve()
  // Das zweite geht danach denselben Weg.
  expect(await other).toEqual({ value: true })
  expect(await first).toEqual({ value: true })
  expect(vi.mocked(provider.steer).mock.calls.map(([{ text }]) => text)).toEqual(['Eins', 'Zwei'])
})

it('lenkt in den Lauf, den das Gerät kannte, auch nach neuer Ausgabe, und ergänzt die Laufkennung selbst', async () => {
  const { phone, second, provider, begin, sessionId } = await chat()
  const runId = await begin()
  provider.steer = vi.fn(async ({ text }: { text: string }) => {
    provider.report(sessionId, { kind: 'steered', runId, text })
    return { value: true as const }
  })
  const { sequence } = (await phone.read())!
  provider.report(sessionId, { kind: 'text-delta', runId, text: 'Mehr' })
  expect(await phone.steer('Weiter', sequence)).toEqual({ value: true })
  expect(provider.steer).toHaveBeenCalledWith({ runId, sessionId, text: 'Weiter' })
  expect(await second.steer('Dazu', sequence)).toEqual({ value: true })
  expect(provider.steer).toHaveBeenCalledTimes(2)
})

it('stellt ohne Lenken an und liefert der Reihe nach, sobald das Projekt wieder offen ist', async () => {
  const { phone, second, begin, finish, access, start, expired } = await chat()
  await begin()
  const { sequence, writable, queues } = (await phone.read())!
  expect({ writable, queues }).toEqual({ writable: false, queues: true })
  expect(await phone.send('Eins', sequence)).toEqual({ value: true })
  expect(await second.send('Zwei', sequence)).toEqual({ value: true })
  expect(start).toHaveBeenCalledOnce()
  finish()
  await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(2))
  finish()
  await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(3))
  expect(start.mock.calls.map(([input]) => input.prompt)).toEqual(['Test', 'Eins', 'Zwei'])
  expect(access.open).toBe(true)
  expect(expired).not.toHaveBeenCalled()
})

it('prüft bei der Zustellung die Kopplung, auch ohne Meldung', async () => {
  const { connection, phone, waiting, item, access, begin, finish, start } = await chat()
  await begin()
  const { sequence } = (await phone.read())!
  expect(await connection.call('sessions.send', { session: 's', sequence, prompt: 'Danach' })).toHaveProperty(
    'ok',
    true
  )
  access.paired = false
  finish()
  await vi.waitFor(() => expect(waiting.has(item)).toBe(false))
  expect(start.mock.calls.map(([input]) => input.prompt)).toEqual(['Test'])
})

it('verwirft nach dem Widerruf nur den wartenden Auftrag und gibt die Reservierung frei', async () => {
  const { phone, begin, finish, access, start, expired, item, draft } = await chat()
  await begin()
  expect(await phone.send('Nicht senden', (await phone.read())!.sequence)).toEqual({ value: true })
  access.paired = false
  finish()
  await vi.waitFor(() => expect(expired).toHaveBeenCalledOnce())
  expect(
    await startNative(item, { ...draft, commandId: 'two', prompt: 'Fenster' }, { current: () => true })
  ).toHaveProperty('value')
  expect(start.mock.calls.map(([input]) => input.prompt)).toEqual(['Test', 'Fenster'])
})

it('merkt einen Fensterauftrag im Lauf des Geräts in derselben Reservierung vor', async () => {
  const { phone, item, draft, finish, start, ownership } = await chat()
  expect(await phone.send('Gerät', (await phone.read())!.sequence)).toEqual({ value: true })
  const reserve = vi.spyOn(ownership, 'request')
  const next = startNative(item, draft, { current: () => true })
  expect(reserve).toHaveBeenCalledWith(draft.sessionId, 'interactive')
  finish()
  expect(await next).toHaveProperty('value')
  expect(start.mock.calls.map(([input]) => input.prompt)).toEqual(['Gerät', 'Test'])
})

it('lässt die erste Antwort an einer Rückfrage gelten und nimmt die zweite vom Gerät nicht an', async () => {
  const { phone, item, provider, sessionId, begin } = await chat()
  const runId = await begin()
  provider.report(sessionId, {
    kind: 'requested',
    runId,
    request: { kind: 'question', requestId: 'q', actionId: 'a', subject: 'Weiter?' }
  })
  const { sequence } = (await phone.read())!
  const state = item.snapshot
  if (state.phase !== 'active') throw Error('Kein Lauf')
  const { requestId, actionId, subject } = state.pending[0]!
  const answered = vi.spyOn(provider, 'answer')
  expect(await item.answer({ sessionId, runId, requestId, actionId, subject, decision: 'reply', text: 'Ja' })).toEqual({
    value: true
  })
  expect(await phone.act({ id: 's', sequence, runId, requestId, actionId, decision: 'reply', text: 'Nein' })).toEqual({
    reason: 'changed'
  })
  expect(answered).toHaveBeenCalledOnce()
})

it('speichert einen wartenden Auftrag nicht: Mit dem Ende der App ist er weg', async () => {
  const { phone, registry, data, begin, start } = await chat()
  await begin()
  expect(await phone.send('Nur im Speicher', (await phone.read())!.sequence)).toEqual({ value: true })
  registry.dispose()
  expect(start).toHaveBeenCalledOnce()
  expect(savedChats(data)).not.toContain('Nur im Speicher')
})

it('behält beim Unterbrechen des eigenen Laufs einen bereits angenommenen Auftrag des zweiten Geräts', async () => {
  const { phone, second, begin, start } = await chat()
  const runId = await begin()
  const { sequence } = (await phone.read())!
  expect(await second.send('Danach', sequence)).toEqual({ value: true })
  expect(await phone.act({ decision: 'interrupt', id: 's', sequence, runId })).toEqual({ value: true })
  await vi.waitFor(() => expect(start.mock.calls.map(([input]) => input.prompt)).toEqual(['Test', 'Danach']))
})

it('stellt den Auftrag an, wenn der Adapter das Lenken in dieser Version nicht unterstützt', async () => {
  const { phone, begin, provider, finish, start, connection } = await chat()
  await begin()
  provider.steer = async () => ({ reason: 'unsupported' })
  const { sequence } = (await phone.read())!
  const send = writeClient(connection, () => 'sessions.steer').send
  expect(await send('s', 'Danach', sequence, () => true)).toEqual({ value: true })
  finish()
  await vi.waitFor(() => expect(start.mock.calls.map(([input]) => input.prompt)).toEqual(['Test', 'Danach']))
})

it.each(['client:fremd', 'agent:zweiter', 'plugin:analyse'])(
  'behält nach einem Leselauf von %s und einem Neustart die letzte Wahl am Rechner',
  async (by) => {
    const { begin, finish, registry, provider, folders, data, sessionId } = await chat()
    await begin('read-only')
    finish()
    await begin('approval')
    finish()
    await begin('read-only', by)
    finish()
    await registry.shutdown()
    registry.dispose()
    const next = fakeNativeProvider()
    next.capabilities = provider.capabilities
    const resumed = testSessions(data, next, folders)
    const found = resumed.find(absolutePath('/a'), sessionId)
    if ('reason' in found) throw Error(found.reason)
    expect(await found.value.resume()).toHaveProperty('value')
    const start = vi.spyOn(next, 'start')
    const phone = deviceAccess(resumed, found.value).open(() => true)
    expect(await phone.send('Weiter', (await phone.read())!.sequence)).toEqual({ value: true })
    expect(start.mock.calls[0]![0].config.profile).toBe('approval')
  }
)

it('lässt die Wahl am Rechner bei einer eindeutigen Ablehnung durch den Anbieter unverändert', async () => {
  const { begin, finish, start, phone, item, draft } = await chat()
  await begin('approval')
  finish()
  start.mockResolvedValueOnce({ reason: 'unsupported' })
  expect(await startNative(item, draft, { current: () => true })).toHaveProperty('reason', 'unsupported')
  expect(await phone.send('Weiter', (await phone.read())!.sequence)).toEqual({ value: true })
  expect(start.mock.calls[2]![0].config.profile).toBe('approval')
})

it('sichert bei einem älteren Stand die bisherige Wahl vor dem ersten fremden Auftrag', async () => {
  const { begin, finish, item, phone, start } = await chat()
  await begin('approval')
  finish()
  delete item.entry.ownerOptions
  await begin('read-only', 'client:fremd')
  finish()
  expect(await phone.send('Weiter', (await phone.read())!.sequence)).toEqual({ value: true })
  expect(start.mock.calls[2]![0].config.profile).toBe('approval')
})

it.each(['read-only', 'workspace', 'full'] as const)(
  'prüft bei der Zustellung erneut die Rechnerwahl %s',
  async (profile) => {
    const { phone, begin, finish, item, start, draft } = await chat()
    await begin('approval')
    expect(await phone.send('Danach', (await phone.read())!.sequence)).toEqual({ value: true })
    item.entry.ownerOptions = { ...draft.options, profile }
    finish()
    await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(2))
    expect(start.mock.calls[1]![0].config.profile).toBe('read-only')
    expect(item.entry.ownerOptions?.profile).toBe(profile)
  }
)

it('behält beim Agentenauftrag trotz Rechnerwahl approval den Lesemodus', async () => {
  const { begin, finish, item, draft, start } = await chat()
  await begin('approval')
  finish()
  const result = await startNative(
    item,
    { ...draft, options: { ...draft.options, profile: 'read-only' } },
    { current: () => true, by: 'agent:test', profileSource: 'preserve' }
  )
  expect(result).toHaveProperty('value')
  expect(start.mock.calls[1]![0].config.profile).toBe('read-only')
  expect(item.entry.ownerOptions?.profile).toBe('approval')
})
