/** Auch wenn das Fenster nach dem Start verschwindet, räumt der Kern nur die übergebene Fassung ab. */
import { expect, it, vi, onTestFinished } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { memoryAppData } from '@tests/fakes/app-data'
import { openDraftSessions } from './session-drafts.testutil'

async function prepareDraft(retry: boolean) {
  const { appData } = memoryAppData()
  const { service, history, sessions } = openDraftSessions(appData)
  let current = sessions
  onTestFinished(() => current.dispose())
  const root = absolutePath('/repo')
  const composer = 'pr:5'
  const draft = { text: 'Test', revision: 'A', quote: '', items: [], references: [] }
  expect(sessions.composerDraft(root, composer, { previous: null, draft })).toEqual({ value: draft })
  const request = retry ? { composer, restore: true } : { composer, revision: draft.revision }
  const opened = await sessions.open(root, undefined, undefined, undefined, undefined, request)
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId } = opened.value.snapshot
  const found = sessions.find(root, sessionId)
  if ('reason' in found) throw Error(found.reason)
  if (retry) {
    expect(service.commands.markFirst(sessionId)).toBe(true)
    found.value.entry.conversation.history.push({
      commandId: 'abgerissen',
      prompt: 'Test',
      references: [],
      events: []
    })
    expect(sessions.composerDraft(root, composer)).toEqual({ value: { ...draft, dispatchUnclear: true } })
  }
  const newer = { ...draft, revision: 'B', text: 'noch nicht gesendet' }
  function edit() {
    expect(sessions.composerDraft(root, composer, { previous: 'A', draft: newer })).toEqual({ value: newer })
  }
  const send = (commandId: string) =>
    found.value.start({
      commandId,
      sessionId,
      prompt: 'Test',
      references: [],
      options: { profile: 'read-only', model: 'm', effort: null }
    })
  function expectStoredDraft(mode: string) {
    const expected = mode === 'geändert' || mode === 'Schreibfehler mit Änderung' ? newer : null
    if (mode === 'Schreibfehler nach Neustart') {
      sessions.dispose()
      current = openDraftSessions(appData).sessions
    }
    expect(current.composerDraft(root, composer)).toEqual({ value: expected })
    expect(history.drafts!.read(root, composer)).toEqual({ value: expected ?? undefined })
  }
  return { history, send, edit, expectStoredDraft }
}

it.each(['Schreibfehler nach Neustart', 'PR', 'erneut', 'geändert', 'Schreibfehler', 'Schreibfehler mit Änderung'])(
  'löscht nach Start nur die bestätigte Fassung (%s)',
  async (mode) => {
    const { history, send, edit, expectStoredDraft } = await prepareDraft(mode === 'erneut')
    if (mode === 'geändert') edit()
    const clear = vi.spyOn(history.drafts!, 'clear')
    const failed = mode.startsWith('Schreibfehler')
    if (failed) clear.mockReturnValueOnce({ reason: 'storage' })
    expect(await send('jetzt')).toHaveProperty('value')
    expect(await send('weiter')).toHaveProperty('value')
    expect(clear).toHaveBeenCalledOnce()
    if (mode === 'Schreibfehler mit Änderung') edit()
    expectStoredDraft(mode)
  }
)

it('behält beim Tippen während des Anbieterstarts nur den neuen Chatentwurf', async () => {
  const { appData } = memoryAppData()
  const { sessions, provider, history, service } = openDraftSessions(appData)
  onTestFinished(() => sessions.dispose())
  const root = absolutePath('/repo')
  const composer = 'übergabe'
  const draft = { text: 'Auftrag', revision: 'A', quote: '', items: [], references: [] }
  expect(sessions.composerDraft(root, composer, { previous: null, draft })).toEqual({ value: draft })
  const opened = await sessions.open(root, undefined, undefined, undefined, undefined, { composer, restore: true })
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId } = opened.value.snapshot
  const found = sessions.find(root, sessionId)
  if ('reason' in found) throw Error(found.reason)
  const next = { ...draft, revision: 'B', text: 'Neue Frage' }
  const start = provider.start.bind(provider)
  vi.spyOn(provider, 'start').mockImplementationOnce((input) => {
    expect(sessions.composerDraft(root, composer)).toEqual({ value: { ...draft, dispatchUnclear: true } })
    expect(sessions.composerDraft(root, composer, { previous: 'A', draft: { ...draft, revision: 'C' } })).toEqual({
      reason: 'busy'
    })
    expect(sessions.saveDraft(root, { sessionId, previous: 'A', draft: next })).toEqual({ value: true })
    return start(input)
  })
  expect(
    await found.value.start({
      commandId: 'erste',
      sessionId,
      prompt: draft.text,
      references: [],
      options: { profile: 'read-only', model: 'm', effort: null }
    })
  ).toHaveProperty('value')
  expect(found.value.entry.draft).toEqual(next)
  expect(history.drafts!.read(root, composer)).toEqual({ value: undefined })
  expect(service.read.get(sessionId)?.origin.composerRevision).toBe('A')
})

async function uncertain() {
  const { appData } = memoryAppData()
  const { sessions, provider } = openDraftSessions(appData)
  onTestFinished(() => sessions.dispose())
  const root = absolutePath('/repo')
  const composer = 'pr:5'
  const draft = { text: 'Auftrag', revision: 'A', quote: '', items: [], references: [] }
  expect(sessions.composerDraft(root, composer, { previous: null, draft })).toEqual({ value: draft })
  const launch = (revision: string) =>
    sessions.open(root, undefined, undefined, undefined, undefined, { composer, revision })
  const opened = await launch('A')
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId } = opened.value.snapshot
  const found = sessions.find(root, sessionId)
  if ('reason' in found) throw Error(found.reason)
  vi.spyOn(provider, 'start').mockResolvedValueOnce({ reason: 'unclear' })
  await found.value.start({
    commandId: 'erste',
    sessionId,
    prompt: draft.text,
    references: [],
    options: { profile: 'read-only', model: 'm', effort: null }
  })
  return { sessions, appData, root, composer, draft, launch, provider }
}

it('kennzeichnet den unbestätigten Versand auch nach einem Neustart ohne den Entwurf zu ändern', async () => {
  const { sessions, appData, root, composer, draft } = await uncertain()
  const expected = { value: { ...draft, dispatchUnclear: true } }
  expect(sessions.composerDraft(root, composer)).toEqual(expected)
  sessions.dispose()
  const next = openDraftSessions(appData)
  onTestFinished(() => next.sessions.dispose())
  expect(next.sessions.composerDraft(root, composer)).toEqual(expected)
  expect(next.history.drafts!.read(root, composer)).toEqual({ value: draft })
})

it('erlaubt bei unbestätigtem Versand nur eine geänderte Eingabe', async () => {
  const { sessions, root, composer, draft, launch } = await uncertain()
  const change = (text: string) =>
    sessions.composerDraft(root, composer, { previous: 'A', draft: { ...draft, revision: 'B', text } })
  expect(change(' Auftrag\n')).toEqual({ reason: 'busy' })
  expect(change('Neuer Auftrag')).toHaveProperty('value')
  expect(sessions.composerDraft(root, composer)).toEqual({ value: { ...draft, revision: 'B', text: 'Neuer Auftrag' } })
  expect(await launch('B')).toHaveProperty('value')
})

it('öffnet dieselbe übergebene Revision nicht zweimal', async () => {
  const { launch, provider } = await uncertain()
  const spy = vi.spyOn(provider, 'open')
  expect(await launch('A')).toEqual({ reason: 'busy' })
  expect(spy).not.toHaveBeenCalled()
})
