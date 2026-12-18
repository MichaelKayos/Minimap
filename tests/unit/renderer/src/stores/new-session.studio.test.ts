import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { dialogRequest } from '@src/renderer/src/sessions/dialog-preset'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { sid } from '@tests/fakes/session-id'

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  api.answer(contract.studio.assign, () => ({ ok: true }))
  setActivePinia(createPinia())
})

const prototype = 'pr-01m9k00000000000aa'
const request = { folder: '', name: 'Liste', prompt: 'Arbeite am Prototyp' }

describe('Neue Session aus dem Studio (design-studio/08, Q8)', () => {
  it('meldet nur einen gelungenen Start, mit Session und Auftrag', async () => {
    const newSessions = useNewSessionStore()
    const launched: unknown[] = []
    newSessions.onSessionLaunched((id, sent) => launched.push([id, sent]))
    api.answer(contract.newSession.start, () => ({ ok: false, failure: { kind: 'cli-failed', message: 'nein' } }))
    await newSessions.startNewSession(request)
    expect(launched).toEqual([])
    api.answer(contract.newSession.start, () => ({ ok: true, sessionId: sid('neu') }))
    await newSessions.startNewSession(request)
    expect(launched).toEqual([['neu', request]])
  })

  it('ordnet die Session dem Prototyp zu, dessen Dialog sie startete', async () => {
    const studio = useStudioStore()
    studio.follow()
    const sent = dialogRequest(request, { ...request, prototype })
    api.answer(contract.newSession.start, () => ({ ok: true, sessionId: sid('neu') }))
    await useNewSessionStore().startNewSession(sent)
    await flushPromises()
    expect(api.studio.assign).toHaveBeenCalledWith({ id: prototype, expected: null, session: 'neu' })
  })

  it('fängt nach einem gescheiterten Start keinen anderen Start', async () => {
    const studio = useStudioStore()
    const newSessions = useNewSessionStore()
    studio.follow()
    const sent = dialogRequest(request, { ...request, prototype })
    api.answer(contract.newSession.start, () => ({ ok: false, failure: { kind: 'cli-failed', message: 'nein' } }))
    await newSessions.startNewSession(sent)
    api.answer(contract.newSession.start, () => ({ ok: true, sessionId: sid('andere') }))
    await newSessions.startNewSession(request)
    await flushPromises()
    expect(api.studio.assign).not.toHaveBeenCalled()
  })
})

describe('„Prototyp erstellen“ (design-studio/08, Q8)', () => {
  it('wählt die Vorlage „Clickdummy“ vor und legt beim Abbrechen nichts an', async () => {
    const studio = useStudioStore()
    const newSessions = useNewSessionStore()
    const dialogs = useDialogsStore()
    studio.follow()
    studio.createWithSession()
    const shown = dialogs.open
    expect(shown).toMatchObject({ kind: 'new-session', preset: { name: 'Prototyp', prototype: expect.any(String) } })
    const preset = shown?.kind === 'new-session' ? shown.preset : undefined
    expect(preset?.prompt).toContain('.scratch/<bereich>/prototype/<thema>/clickdummy.html')
    dialogs.close('new-session')
    // Ein späterer Start anderswo legt den Prototyp auch nicht an.
    api.answer(contract.newSession.start, () => ({ ok: true, sessionId: sid('andere') }))
    await newSessions.startNewSession({ name: 'Andere', prompt: 'x', folder: '' })
    await flushPromises()
    expect(api.studio.create).not.toHaveBeenCalled()
  })

  it('legt den Prototyp erst nach dem Start an, nicht bei einem gescheiterten', async () => {
    const studio = useStudioStore()
    const newSessions = useNewSessionStore()
    const dialogs = useDialogsStore()
    api.answer(contract.studio.create, () => ({ ok: true }))
    studio.follow()
    studio.createWithSession()
    const preset = dialogs.open?.kind === 'new-session' ? dialogs.open.preset : undefined
    const sent = dialogRequest({ folder: '', name: preset!.name, prompt: preset!.prompt }, preset)
    dialogs.close('new-session')
    api.answer(contract.newSession.start, () => ({ ok: false, failure: { kind: 'cli-failed', message: 'nein' } }))
    await newSessions.startNewSession(sent)
    await flushPromises()
    expect(api.studio.create).not.toHaveBeenCalled()
    api.answer(contract.newSession.start, () => ({ ok: true, sessionId: sid('neu') }))
    await newSessions.retryNewSession()
    await flushPromises()
    expect(api.studio.create).toHaveBeenCalledWith({ id: preset?.prototype, name: 'Prototyp', source: null })
    expect(api.studio.assign).toHaveBeenCalledWith({ id: preset?.prototype, expected: null, session: 'neu' })
    expect(studio.selected).toBe(preset?.prototype)
  })
})

it('behält den Auftrag über die Terminalfrage und startet bei doppelter Bestätigung nur einmal', async () => {
  const studio = useStudioStore()
  studio.follow()
  const sessions = useNewSessionStore()
  const sent = dialogRequest(request, { ...request, prototype })
  api.answer(contract.newSession.start, () => ({
    ok: false,
    failure: { kind: 'workspace-trust', message: 'Vertrauen?' }
  }))
  await sessions.startNewSession(sent)
  expect(api.studio.assign).not.toHaveBeenCalled()
  expect(useTerminalsStore().newSession?.request?.studioLaunch?.id).toBe(sent.studioLaunch!.id)
  api.answer(contract.newSession.start, () => ({ ok: true, sessionId: sid('neu') }))
  sessions.startInTerminal({ size: { cols: 80, rows: 24 } })
  sessions.startInTerminal({ size: { cols: 80, rows: 24 } })
  await flushPromises()
  expect(api.newSession.start).toHaveBeenCalledTimes(2)
  expect(api.newSession.start.mock.calls[1]![0].request).toEqual({ ...request, studio: true })
  expect(api.studio.assign).toHaveBeenCalledExactlyOnceWith({ id: prototype, expected: null, session: 'neu' })
})

it('unterscheidet gleiche Eingaben und repariert nur die fehlgeschlagene Zuordnung', async () => {
  const studio = useStudioStore()
  studio.follow()
  const sessions = useNewSessionStore()
  const first = dialogRequest(request, { ...request, prototype, createPrototype: true })
  const other = 'pr-01m9k00000000000ab'
  const second = dialogRequest(request, { ...request, prototype: other })
  expect(second.studioLaunch!.id).not.toBe(first.studioLaunch!.id)
  let starts = 0
  api.answer(contract.newSession.start, () => ({ ok: true, sessionId: sid(++starts === 1 ? 'eins' : 'zwei') }))
  api.answer(contract.studio.create, () => ({ ok: true }))
  api.answer(contract.studio.assign, () => ({ reason: 'failed' }))
  await sessions.startNewSession(first)
  await flushPromises()
  api.answer(contract.studio.assign, () => ({ ok: true }))
  await sessions.startNewSession(second)
  await flushPromises()
  expect(api.studio.assign.mock.calls.map(([item]) => item)).toEqual([
    { id: prototype, expected: null, session: 'eins' },
    { id: other, expected: null, session: 'zwei' }
  ])
  const id = first.studioLaunch!.id
  expect(studio.repairs.get(id)?.session).toBe('eins')
  await Promise.all([studio.retryLink(id), studio.retryLink(id)])
  expect(studio.repairs.size).toBe(0)
  expect(api.newSession.start).toHaveBeenCalledTimes(2)
  expect(api.studio.create).toHaveBeenCalledTimes(1)
  expect(api.studio.assign).toHaveBeenCalledTimes(3)
  expect(api.studio.assign).toHaveBeenLastCalledWith({ id: prototype, expected: null, session: 'eins' })
})

it('verwirft nach neuer Zuordnung die ältere Reparatur desselben Prototyps', async () => {
  const studio = useStudioStore()
  studio.follow()
  const sessions = useNewSessionStore()
  const first = dialogRequest(request, { ...request, prototype })
  const second = dialogRequest(request, { ...request, prototype })
  api.answer(contract.studio.assign, () => ({ reason: 'failed' }))
  let starts = 0
  api.answer(contract.newSession.start, () => ({ ok: true, sessionId: sid(++starts === 1 ? 'eins' : 'zwei') }))
  await sessions.startNewSession(first)
  await flushPromises()
  const id = first.studioLaunch!.id
  expect(studio.repairs.has(id)).toBe(true)
  api.answer(contract.studio.assign, () => ({ ok: true }))
  await sessions.startNewSession(second)
  await flushPromises()
  await studio.retryLink(id)
  expect(api.studio.assign).toHaveBeenCalledTimes(2)
  expect(studio.repairs.has(id)).toBe(false)
})

it('bewahrt die Zuordnung eines anderen Fensters während der Terminalfrage und benennt die gestartete Session', async () => {
  const studio = useStudioStore()
  studio.follow()
  const sessions = useNewSessionStore()
  const dialogs = useDialogsStore()
  const snapshot = (revision: number, owner: string) =>
    api.emit('studio.snapshot', {
      revision,
      problems: [],
      unset: [],
      prototypes: [
        {
          kind: 'editable',
          id: prototype,
          file: `.minimap/studio/prototypes/${prototype}.json`,
          version: 'v1',
          createdAt: '2026-12-12T09:00:00.000Z',
          name: 'Liste',
          source: null,
          openNotes: 0,
          session: sid(owner)
        }
      ]
    })
  snapshot(1, 'vorher')
  studio.newSessionFor(prototype)
  const preset = dialogs.open?.kind === 'new-session' ? dialogs.open.preset : undefined
  snapshot(2, 'im-dialog')
  const sent = dialogRequest(request, preset)
  dialogs.close('new-session')
  api.answer(contract.newSession.start, () => ({
    ok: false,
    failure: { kind: 'workspace-trust', message: 'Vertrauen?' }
  }))
  await sessions.startNewSession(sent)
  snapshot(3, 'anderswo')
  api.answer(contract.newSession.start, () => ({ ok: true, sessionId: sid('neu') }))
  api.answer(contract.studio.assign, () => ({ reason: 'changed' }))
  sessions.startInTerminal({ size: { cols: 80, rows: 24 } })
  await flushPromises()
  expect(api.studio.assign).toHaveBeenCalledExactlyOnceWith({ id: prototype, expected: 'vorher', session: 'neu' })
  expect(studio.repairs.size).toBe(0)
  expect(useNoticesStore().notice?.text).toContain('neu')
  expect(useNoticesStore().notice?.text).toContain('Zuordnung')
  expect(useNoticesStore().notice?.text).toContain('Liste')
  expect(useNoticesStore().ofKind('window')?.ttl).toBe(0)
  await studio.retryLink(sent.studioLaunch!.id)
  expect(api.studio.assign).toHaveBeenCalledTimes(1)
  expect(api.newSession.start).toHaveBeenCalledTimes(2)
})
