import { jsonNativeHistory } from '@src/main/adapters/app-data/native-history'
import { expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { actionId, nativeRequestId as requestId } from '@src/shared/sessions/native-values'
import { absolutePath } from '@src/shared/brands'
import { createNativeSessions } from '@src/main/sessions'
import { createSessionOwnership } from '@src/main/providers'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { nativeAppData } from '@tests/fakes/native-app-data'
import type { ProviderAnswer } from '@src/shared/sessions/native-provider'

const root = absolutePath('/a')

/** Ein Lauf mit Freigaben; der Anbieter bestätigt jede Antwort mit seinem eigenen `resolved`. */
async function approvalRun(allows?: () => boolean) {
  const data = nativeAppData()
  const provider = fakeNativeProvider('wait')
  const source = vi.spyOn(provider, 'open')
  const readText = vi.fn(async () => ({ text: 'alt', version: '1' }))
  const registry = createNativeSessions(
    jsonNativeHistory(data),
    provider,
    fakeNativeFolders(),
    { readText },
    allows,
    createSessionOwnership()
  )
  const opened = await registry.open(root)
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId } = opened.value.snapshot
  const found = registry.find(root, sessionId)
  const source0 = source.mock.calls[0]?.[1]
  if ('reason' in found || !source0) throw Error('Quelle fehlt')
  const emit = source0
  const item = found.value
  provider.capabilities = async () => ({
    value: {
      version: '1',
      models: [{ id: 'm', efforts: [], defaultEffort: null }],
      profiles: ['approval'],
      features: {
        stream: 'confirmed',
        sandbox: 'confirmed',
        'file-approval': 'confirmed',
        'command-approval': 'confirmed'
      }
    }
  })
  const options = { profile: 'approval' as const, effort: null, model: 'm', shell: true as const }
  await item.start({ commandId: 'one', sessionId, prompt: 'Test', references: [], options })
  if (item.snapshot.phase !== 'active') throw Error('Lauf fehlt')
  const run = { sessionId, runId: item.snapshot.runId }
  const next = () => ({ ...run, sequence: item.snapshot.sequence + 1 })
  const answer = vi.spyOn(provider, 'answer').mockImplementation(async (input: ProviderAnswer) => {
    emit({
      ...next(),
      kind: 'resolved',
      decision: input.decision,
      requestId: input.requestId,
      actionId: input.actionId
    })
    return { value: true }
  })
  function request(id: string, kind: 'file' | 'command' | 'tool' = 'file', tool?: string, serverEntry?: string) {
    const target = {
      requestId: parse(requestId, id),
      actionId: parse(actionId, 'act-' + id),
      subject: 'src/' + id + '.ts'
    }
    if (kind === 'file') {
      const tool = {
        actionId: target.actionId,
        action: 'file',
        target: target.subject,
        status: 'running',
        provenance: 'proposal'
      } as const
      emit({ ...next(), kind: 'tool', tool })
    }
    emit({
      ...next(),
      kind: 'requested',
      request: { ...target, kind, ...(tool && { tool }), ...(serverEntry && { serverEntry }) }
    })
    return { ...run, ...target }
  }
  const settled = () => new Promise((resolve) => setTimeout(resolve, 0))
  const decisions = () =>
    item.entry.conversation.history.flatMap((turn) =>
      turn.events.flatMap((event) => (event.kind === 'resolved' ? [event.decision] : []))
    )
  return { item, data, provider, readText, answer, request, emit, next, settled, decisions, sessionId }
}

it('erlaubt eine Dateiänderung für die Session und schickt dem Anbieter nur ein einfaches „approve“', async () => {
  const { item, answer, request, decisions } = await approvalRun()
  const first = request('a')
  expect(await item.answer({ ...first, decision: 'approve-session' })).toEqual({ value: true })
  expect(answer).toHaveBeenCalledWith({ ...first, decision: 'approve' })
  expect(decisions()).toEqual(['approve-session'])
  expect(item.grants()).toEqual([{ kind: 'file' }])
})

it('gibt weitere Dateiänderungen über dieselbe Prüfung frei wie ein Klick, Befehle nie', async () => {
  const { item, answer, readText, request, settled, decisions } = await approvalRun()
  await item.answer({ ...request('a'), decision: 'approve-session' })
  readText.mockClear()
  const second = request('b')
  await settled()
  expect(answer).toHaveBeenLastCalledWith({ ...second, decision: 'approve' })
  expect(readText).toHaveBeenCalled()
  expect(decisions()).toEqual(['approve-session', 'approve-session'])
  request('c', 'command')
  await settled()
  expect(answer).toHaveBeenCalledTimes(2)
  expect(item.snapshot).toMatchObject({ pending: [{ kind: 'command' }] })
})

it('verweigert „Für diese Session erlauben“ für Befehle mit geschlossenem Grund', async () => {
  const { item, answer, request } = await approvalRun()
  expect(await item.answer({ ...request('c', 'command'), decision: 'approve-session' })).toEqual({
    reason: 'unsupported'
  })
  expect(answer).not.toHaveBeenCalled()
  expect(item.grants()).toEqual([])
})

it('lässt eine Folgeanfrage ohne aktuelles Recht offen und fragt dann wieder', async () => {
  let allowed = true
  const { item, answer, request, settled } = await approvalRun(() => allowed)
  await item.answer({ ...request('a'), decision: 'approve-session' })
  allowed = false
  request('b')
  await settled()
  expect(answer).toHaveBeenCalledOnce()
  expect(item.snapshot).toMatchObject({ pending: [{ kind: 'file' }] })
})

it('übernimmt ein „approve-session“ des Anbieters ohne eigene Antwort nur als einfache Freigabe', async () => {
  const { item, request, emit, next, decisions } = await approvalRun()
  const first = request('a')
  emit({
    ...next(),
    kind: 'resolved',
    decision: 'approve-session',
    requestId: first.requestId,
    actionId: first.actionId
  })
  expect(decisions()).toEqual(['approve'])
  expect(item.grants()).toEqual([])
})

it('hält die Erlaubnis über das Laufende hinaus, speichert sie nie und verwirft sie beim Schließen', async () => {
  const { item, data, request, emit, next, sessionId } = await approvalRun()
  await item.answer({ ...request('a'), decision: 'approve-session' })
  emit({ ...next(), kind: 'completed' })
  expect(item.snapshot.phase).toBe('free')
  expect(item.grants()).toEqual([{ kind: 'file' }])
  const stored = JSON.stringify(data.readChecked('native-sessions.json'))
  expect(stored).toContain('approve-session')
  expect(stored).not.toMatch(/grant/i)
  const restarted = createNativeSessions(jsonNativeHistory(data), fakeNativeProvider('wait'), fakeNativeFolders()).find(
    root,
    sessionId
  )
  expect(restarted).toMatchObject({ value: expect.anything() })
  if ('value' in restarted) expect(restarted.value.grants()).toEqual([])
  expect(await item.close()).toEqual({ value: true })
  expect(item.grants()).toEqual([])
})

it('erlaubt ein Werkzeug für die Session und gibt nur weitere Aufrufe desselben Werkzeugs frei (ollama-integration/11)', async () => {
  const { item, answer, request, settled, decisions } = await approvalRun()
  const first = request('a', 'tool', 'docs__search')
  expect(await item.answer({ ...first, decision: 'approve' })).toEqual({ value: true })
  expect(item.grants()).toEqual([])
  const second = request('b', 'tool', 'docs__search')
  expect(await item.answer({ ...second, decision: 'approve-session' })).toEqual({ value: true })
  expect(answer).toHaveBeenLastCalledWith({ ...second, decision: 'approve' })
  expect(item.grants()).toEqual([{ kind: 'tool', name: 'docs__search' }])
  const third = request('c', 'tool', 'docs__search')
  await settled()
  expect(answer).toHaveBeenLastCalledWith({ ...third, decision: 'approve' })
  request('d', 'tool', 'docs__fetch')
  await settled()
  expect(answer).toHaveBeenCalledTimes(3)
  expect(item.snapshot).toMatchObject({ pending: [{ kind: 'tool', tool: 'docs__fetch' }] })
  expect(decisions()).toEqual(['approve', 'approve-session', 'approve-session'])
})

it('gibt ein Werkzeug nach geändertem Servereintrag nicht mehr ohne Klick frei (G35)', async () => {
  const { item, answer, request, settled } = await approvalRun()
  const first = request('a', 'tool', 'docs__search', 'a1b2c3d4e5f6')
  expect(await item.answer({ ...first, decision: 'approve-session' })).toEqual({ value: true })
  expect(item.grants()).toEqual([{ kind: 'tool', name: 'docs__search', serverEntry: 'a1b2c3d4e5f6' }])
  request('b', 'tool', 'docs__search', 'a1b2c3d4e5f6')
  await settled()
  expect(answer).toHaveBeenCalledTimes(2)
  request('c', 'tool', 'docs__search', '0f0f0f0f0f0f')
  await settled()
  expect(answer).toHaveBeenCalledTimes(2)
  expect(item.snapshot).toMatchObject({
    pending: [{ kind: 'tool', tool: 'docs__search', serverEntry: '0f0f0f0f0f0f' }]
  })
  // Die neue Erlaubnis ersetzt die erloschene desselben Werkzeugs.
  const fourth = request('d', 'tool', 'docs__search', '0f0f0f0f0f0f')
  expect(await item.answer({ ...fourth, decision: 'approve-session' })).toEqual({ value: true })
  expect(item.grants()).toEqual([{ kind: 'tool', name: 'docs__search', serverEntry: '0f0f0f0f0f0f' }])
})

it('verweigert „Für diese Session erlauben“ für ein Werkzeug ohne Namen', async () => {
  const { item, answer, request } = await approvalRun()
  expect(await item.answer({ ...request('a', 'tool'), decision: 'approve-session' })).toEqual({
    reason: 'unsupported'
  })
  expect(answer).not.toHaveBeenCalled()
})
