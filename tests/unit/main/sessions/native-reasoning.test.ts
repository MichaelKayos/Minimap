// native-agent-sessions/56: Die Überlegung steht wie Antworttext im Journal der Session und übersteht einen Neustart.
import { expect, it } from 'vitest'
import { parse } from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { conversation } from '@src/shared/contract/native'
import { createNativeSessions } from '@src/main/sessions'
import { createSessionOwnership } from '@src/main/providers'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { jsonNativeHistory } from '@src/main/adapters/app-data/native-history'

const root = absolutePath('/a')
const options = { profile: 'read-only' as const, effort: null, model: 'm' }

async function thinkingRun() {
  const data = nativeAppData()
  const provider = fakeNativeProvider('thinking')
  const registry = createNativeSessions(
    jsonNativeHistory(data),
    provider,
    fakeNativeFolders(),
    undefined,
    undefined,
    createSessionOwnership()
  )
  const opened = await registry.open(root)
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId } = opened.value.snapshot
  const found = registry.find(root, sessionId)
  if ('reason' in found) throw Error(found.reason)
  await found.value.start({ commandId: 'one', sessionId, prompt: 'Test', references: [], options })
  return { data, registry, item: found.value, sessionId }
}
const kinds = (events: readonly { kind: string }[]) => events.map((event) => event.kind)

it('hält die Überlegung eines abgebrochenen Laufs im Journal und zeigt sie nach dem Neustart wieder', async () => {
  const { data, item, sessionId } = await thinkingRun()
  const { snapshot } = item
  if (snapshot.phase !== 'active') throw Error('Lauf fehlt')
  await item.interrupt({ sessionId, runId: snapshot.runId })
  expect(kinds(item.entry.conversation.history[0]!.events)).toEqual([
    'started',
    'reasoning',
    'reasoning',
    'reasoning',
    'interrupted'
  ])
  const restarted = createNativeSessions(jsonNativeHistory(data), fakeNativeProvider('complete'), fakeNativeFolders())
  const found = restarted.find(root, sessionId)
  if ('reason' in found) throw Error(found.reason)
  const saved = parse(conversation, found.value.entry.conversation)
  expect(saved.history[0]!.events.filter((event) => event.kind === 'reasoning')).toEqual([
    expect.objectContaining({ text: '', observedAt: 1000 }),
    expect.objectContaining({ text: 'Plan', observedAt: 1400 }),
    expect.objectContaining({ text: '', observedAt: 2000 })
  ])
})
