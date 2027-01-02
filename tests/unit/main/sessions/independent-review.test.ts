import { jsonCallFiles } from '@src/main/adapters/app-data/call-files'
import { memoryHistory } from '@tests/fakes/native-history'
import { it, expect, vi } from 'vitest'
import { absolutePath, entryPath } from '@src/shared/brands'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { memoryFiles } from '@tests/fakes/memory-files'
import { testNativeSessions as createNativeSessions } from '@tests/fakes/native-registry'
import * as v from 'valibot'
import { nativeMessage } from '@src/shared/sessions/native-provider'
import { useLanguage } from '@src/shared/i18n/current'
import { independentMaterialBudget } from '@src/shared/workflow/independent-review'
import { catalogueTexts, type PromptTextOf } from '@src/shared/prompts/text-of'
import { createPrompts } from '@src/main/prompts'
import { PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import { testSessionRegister } from '@tests/fakes/session-service'
import { fakeAppData } from '@tests/fakes/app-data'

const root = absolutePath('/app')
const entry = entryPath('feature.ts')
const original = 'export const ready=true'
const fixture = { [entry]: original, 'ticket.md': '- [ ] Offen', '.minimap/workflow.json': '{}' }
function setup(promptText?: PromptTextOf) {
  const files = memoryFiles(fixture)
  const provider = fakeNativeProvider()
  const permit = vi.fn(() => true)
  const book = testSessionRegister(
    { read: () => ({ ok: true, value: undefined }), update: () => ({ ok: true }) },
    { error: vi.fn() }
  )
  const sessions = createNativeSessions(
    memoryHistory(nativeAppData()),
    provider,
    fakeNativeFolders(),
    files,
    permit,
    undefined,
    [],
    { promptText, sessionRegister: book }
  )
  const input = {
    providerId: provider.id,
    model: 'm',
    brief: 'Prüfe ready',
    revision: 'head',
    reads: [{ entry, version: files.hash.sha256OfText(original) }],
    allowed: vi.fn(() => true),
    signal: new AbortController().signal
  }
  const run = () => sessions.review(root, input)
  const reply = JSON.stringify({
    revision: 'head',
    recommendation: '- 2026-12-15, Review: abnehmen — Geprüft',
    observations: ['ready'],
    unchecked: []
  })
  return { run, input, files, permit, provider, reply, book }
}
it('lehnt ein bloßes Leseprofil ohne technisch getrennte Review ab', async () => {
  const { run, provider, book } = setup()
  const start = vi.spyOn(provider, 'start')
  expect(await run()).toEqual({ reason: 'unsupported' })
  expect(start).not.toHaveBeenCalled()
  expect(book.snapshot().records).toEqual([])
})
it('übergibt nur die erlaubte Fassung und validiert die Empfehlung getrennt', async () => {
  const { run, files, provider, reply } = setup()
  const send = vi.fn(async () => ({ value: reply }))
  provider.review = send
  expect(await run()).toMatchObject({ value: { revision: 'head', verdict: { verdict: 'accept' }, unchecked: [] } })
  expect(send).toHaveBeenCalledWith(expect.objectContaining({ prompt: expect.stringContaining(original) }))
  expect(JSON.stringify(send.mock.calls)).not.toContain('Offen')
  for (const [path, text] of Object.entries(fixture))
    expect(await files.readText(root, entryPath(path))).toMatchObject({ text })
})
it.each(['Edit', 'Write', 'Bash', 'MCP'])('verweigert den Schreibversuch %s im Ergebnisweg', async (tool) => {
  const { run, provider, reply, files } = setup()
  provider.review = async () => ({ value: JSON.stringify({ ...JSON.parse(reply), tool }) })
  expect(await run()).toEqual({ reason: 'invalid-result' })
  for (const [path, text] of Object.entries(fixture))
    expect(await files.readText(root, entryPath(path))).toMatchObject({ text })
})
it('verweigert fehlende Freigaben vor dem ersten Lesen und sendet keine abweichende Fassung', async () => {
  const { run, input, files, provider, reply } = setup()
  const send = vi.fn(async () => ({ value: reply }))
  provider.review = send
  const read = vi.spyOn(files, 'readText')
  input.allowed.mockReturnValue(false)
  expect(await run()).toEqual({ reason: 'permission-required' })
  expect(read).not.toHaveBeenCalled()
  input.allowed.mockReturnValue(true)
  input.reads = [{ entry, version: 'alte-fassung' }]
  expect(await run()).toEqual({ reason: 'invalid-input' })
  expect(send).not.toHaveBeenCalled()
})
it('sendet nach Widerruf während des Lesens nichts', async () => {
  const { run, files, permit, provider, reply } = setup()
  const send = vi.fn(async () => ({ value: reply }))
  provider.review = send
  const read = files.readText
  vi.spyOn(files, 'readText').mockImplementation(async (...args) => {
    permit.mockReturnValue(false)
    return read(...args)
  })
  expect(await run()).toEqual({ reason: 'permission-required' })
  expect(send).not.toHaveBeenCalled()
})
it('verwirft Antworten nach Widerruf oder mit fremder Fassung', async () => {
  const { run, input, provider, reply } = setup()
  provider.review = async () => ({ value: reply.replace('head', 'other') })
  expect(await run()).toEqual({ reason: 'invalid-result' })
  provider.review = async () => {
    input.allowed.mockReturnValue(false)
    return { value: reply }
  }
  expect(await run()).toEqual({ reason: 'permission-required' })
})
it('nimmt Material bis zum Budget an, ohne es doppelt zu kodieren', async () => {
  const { run, input, provider, reply } = setup()
  const send = vi.fn(async () => ({ value: reply }))
  provider.review = send
  input.reads = []
  const empty = JSON.stringify({ changes: [''] }).length
  input.brief = JSON.stringify({ changes: ['"'.repeat((independentMaterialBudget - empty) / 2)] })
  expect(input.brief.length).toBeLessThanOrEqual(independentMaterialBudget)
  expect(await run()).toHaveProperty('value')
  const prompt = (send.mock.calls[0] as unknown as [{ prompt: string }])[0].prompt
  expect(v.is(nativeMessage.prompt, prompt)).toBe(true)
})
it('nimmt den Auftrag je Sprache aus dem gemeinsamen Text', async () => {
  const { run, provider, reply } = setup()
  const send = vi.fn(async () => ({ value: reply }))
  provider.review = send
  try {
    useLanguage('en')
    await run()
    const prompt = (send.mock.calls[0] as unknown as [{ prompt: string }])[0].prompt
    expect(prompt.startsWith(catalogueTexts('en')('review.independent') + '\n')).toBe(true)
    expect(prompt).toContain('abnehmen')
  } finally {
    useLanguage('de')
  }
})

// cli-aufrufe/16: Die Aufgabe kommt aus dem Dienst der Prompttexte, mit Abweichungen und in der Sprache der App.
const base = PROMPT_CATALOGUE.texts.en['review.independent']
const own = base.replace('Review independently.', 'Review strictly.')
function prompts(text: string) {
  const stored = { texts: { 'review.independent': { en: { text, base } } } }
  return createPrompts({
    file: jsonCallFiles(fakeAppData({ read: () => ({ ok: true, value: stored }) })).prompts,
    language: () => 'en',
    log: { info: vi.fn(), warn: vi.fn() }
  })
}
it('nimmt eine Abweichung des Auftrags aus dem Dienst und liest das Material nie nach Platzhaltern', async () => {
  const service = prompts(own)
  const { run, input, provider, reply } = setup((id) => service.filled(id))
  const send = vi.fn(async (_: { prompt: string }) => ({ value: reply }))
  provider.review = send
  input.brief = 'Prüfe {{block.untrusted}} und {{revision}}'
  expect(await run()).toHaveProperty('value')
  const prompt = send.mock.calls[0]![0].prompt
  expect(
    prompt.startsWith(catalogueTexts('en')('review.independent').replace('independently', 'strictly') + '\n')
  ).toBe(true)
  expect(prompt).toContain('"brief":"Prüfe {{block.untrusted}} und {{revision}}"')
})
it('weist eine Abweichung ohne Urteilswörter ab; die Antwort wird weiter nach ihnen geparst', async () => {
  const service = prompts(own)
  expect(service.setOverride('review.independent', 'de', own.replace('Review: abnehmen — …', 'abnehmen'))).toEqual({
    reason: 'locked-part'
  })
  const { run, provider, reply } = setup((id) => service.filled(id))
  provider.review = async () => ({ value: reply.replace('Review: abnehmen', 'Review: passt') })
  expect(await run()).toEqual({ reason: 'invalid-result' })
})

it('führt genau einen Turn unter der Prüfkennung und speichert weder Material noch Urteil im Register', async () => {
  const { book, run, provider, reply, input } = setup()
  const records = () => book.snapshot().records
  const send = vi.fn(async () => ({ value: reply }))
  const observed = vi.fn()
  provider.review = (request) => {
    observed(request, book.get(request.sessionId))
    return send()
  }
  const answer = await run()
  if ('reason' in answer) throw Error(answer.reason)
  expect(send).toHaveBeenCalledOnce()
  expect(observed).toHaveBeenCalledExactlyOnceWith(
    expect.not.objectContaining({ cwd: expect.anything() }),
    expect.objectContaining({
      kind: 'native',
      source: 'harness',
      lifecycle: 'live',
      activity: 'running',
      origin: { singleTurn: 'review', automatic: true },
      place: { environment: root, cwd: root },
      backend: { provider: provider.id, handles: [answer.value.sessionId] }
    })
  )
  expect(records()).toMatchObject([
    {
      id: answer.value.sessionId,
      lifecycle: 'ended',
      activity: 'free',
      reason: 'exited',
      origin: { singleTurn: 'review' }
    }
  ])
  for (const text of [input.brief, original, 'Geprüft']) expect(JSON.stringify(records())).not.toContain(text)
})

it.each([
  ['Anbieter lehnt ab', 'offline', 'failed'],
  ['Anbieter wirft', 'unavailable', 'failed'],
  ['falsche Fassung', 'invalid-result', 'failed'],
  ['Anbieter bricht ab', 'canceled', 'stopped'],
  ['Aufrufer bricht ab', 'permission-required', 'stopped'],
  ['Erlaubnis entzogen', 'permission-required', 'stopped']
] as const)('schließt das Register auch ohne gültiges Urteil: %s', async (cause, reason, end) => {
  const { book, run, provider, reply, input } = setup()
  const stop = new AbortController()
  input.signal = stop.signal
  provider.review = async () => {
    if (cause === 'Anbieter lehnt ab') return { reason: 'offline' }
    if (cause === 'Anbieter wirft') throw Error('offline')
    if (cause === 'falsche Fassung') return { value: reply.replace('head', 'other') }
    if (cause === 'Anbieter bricht ab') return { reason: 'canceled' }
    if (cause === 'Aufrufer bricht ab') stop.abort()
    else input.allowed.mockReturnValue(false)
    return { value: reply }
  }
  expect(await run()).toEqual({ reason })
  expect(book.snapshot().records).toMatchObject([{ lifecycle: 'ended', reason: end, activity: 'free' }])
})

it('stoppt bei Widerruf schon beim Eintrag im Register vor der Übergabe des Materials', async () => {
  const { book, run, provider, input, reply } = setup()
  const send = vi.fn(async () => ({ value: reply }))
  provider.review = send
  const stop = book.subscribe(({ lifecycle }) => {
    if (lifecycle === 'live') input.allowed.mockReturnValue(false)
  })
  expect(await run()).toEqual({ reason: 'permission-required' })
  stop.dispose()
  expect(send).not.toHaveBeenCalled()
  expect(book.snapshot().records).toMatchObject([{ lifecycle: 'ended', reason: 'stopped' }])
})
