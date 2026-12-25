import { vi } from 'vitest'
import { parse } from 'valibot'
import { actionId, nativeRequestId as requestId } from '@src/shared/sessions/native-values'
import { absolutePath } from '@src/shared/brands'
import { createSessionOwnership } from '@src/main/providers'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { nativeAppData, testSessions } from '@tests/fakes/native-app-data'
const root = absolutePath('/a')
export async function setup(mode: 'wait' | 'complete' = 'wait', allows?: () => boolean) {
  const data = nativeAppData()
  const provider = fakeNativeProvider(mode)
  const source = vi.spyOn(provider, 'open')
  const folders = fakeNativeFolders()
  const readText = vi.fn(async () => ({ text: 'alt', version: '1' }))
  const ownership = createSessionOwnership()
  const registry = testSessions(data, provider, folders, { readText }, allows, ownership)
  const opened = await registry.open(root)
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId } = opened.value.snapshot
  const found = registry.find(root, sessionId)
  const emit = source.mock.calls[0]?.[1]
  if ('reason' in found || !emit) throw Error('Quelle fehlt')
  const item = found.value
  const start = vi.spyOn(provider, 'start')
  const draft = {
    commandId: 'one',
    sessionId,
    prompt: 'Test',
    references: [],
    options: { profile: 'read-only' as const, effort: null, model: 'm' }
  }
  const send = async () => {
    await item.start(draft)
    if (item.snapshot.phase !== 'active') throw Error('Lauf fehlt')
    return item.snapshot.runId
  }
  return { provider, registry, item, sessionId, draft, data, send, start, emit, folders, readText, ownership }
}

export async function fileApproval(deadline?: number, allows?: () => boolean) {
  const { provider, item, sessionId, draft, emit, folders, readText, data, registry } = await setup('wait', allows)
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
  await item.start({ ...draft, options: { ...draft.options, profile: 'approval' } })
  if (item.snapshot.phase !== 'active') throw Error('Lauf fehlt')
  const run = { sessionId, runId: item.snapshot.runId }
  const request = { requestId: parse(requestId, 'q'), actionId: parse(actionId, 'a'), subject: 'src/a.ts' }
  emit({
    ...run,
    sequence: 3,
    kind: 'tool',
    tool: {
      actionId: request.actionId,
      action: 'file',
      target: request.subject,
      status: 'running',
      provenance: 'proposal'
    }
  })
  emit({ ...run, sequence: 4, kind: 'requested', request: { ...request, kind: 'file', deadline } })
  const answer = vi.spyOn(provider, 'answer').mockResolvedValue({ value: true })
  const approve = () => item.answer({ ...run, ...request, decision: 'approve' })
  const end = () => emit({ ...run, sequence: 5, kind: 'interrupted' })
  return { approve, answer, folders, readText, end, data, registry, emit, run, request }
}
