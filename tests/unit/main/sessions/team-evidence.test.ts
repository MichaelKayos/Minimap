import { it, expect } from 'vitest'
import { parse } from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { conversation } from '@src/shared/contract/native'
import { nativeChangesResult } from '@src/shared/sessions/native-changes'
import { parentLink } from '@src/shared/sessions/native-team'
import { collectEvidence, member } from '@src/main/sessions/team-evidence'
import type { NativeEntry } from '@src/main/sessions/native-store'

const sessionId = '127b2e9a-bffc-4d8c-89e2-10665685212a'

it('gibt nur zuordenbare Auszüge frei und kennzeichnet abgeschnittene Belege', () => {
  const { entry, query } = setup()
  const file = {
    entry: 'app.ts',
    sequence: 1,
    state: 'modified',
    origin: 'agent',
    version: 'v',
    before: 'vorher',
    after: 'nachher',
    actions: [],
    hunks: [{ start: 1, removed: ['vorher'], added: ['nachher'] }]
  }
  const change = parse(nativeChangesResult.entries.files.item, file)
  const proof = collectEvidence(
    entry,
    query,
    [{ ...change, origin: 'mixed' }, { ...change, state: 'unavailable' }, change],
    false
  )
  expect(proof.partial).toBe(true)
  expect(proof.items.filter((item) => item.kind === 'change')).toMatchObject([
    { label: 'app.ts:1', text: '-vorher\n+nachher' }
  ])
  const large = collectEvidence(
    entry,
    query,
    [{ ...change, hunks: Array.from({ length: 81 }, (_, i) => ({ start: i + 1, removed: [], added: ['a'] })) }],
    false
  )
  expect(large.partial).toBe(true)
  expect(large.items).toHaveLength(80)
})
const parent = '027b2e9a-bffc-4d8c-89e2-10665685212b'
function setup() {
  const cwd = absolutePath('/repo')
  let count = 0
  const event = (item: object) => ({ sessionId, runId: 'one', sequence: ++count, ...item })
  const tool = (action: string, data: object) =>
    event({ kind: 'tool', tool: { action, actionId: 'check', status: 'completed', provenance: 'provider', ...data } })
  const started = event({ kind: 'started', config: { cwd, model: 'm', effort: null, profile: 'read-only' } })
  const history = [
    {
      commandId: 'first',
      prompt: 'Test',
      events: [
        started,
        tool('command', {
          target: 'npm test',
          exitCode: 1,
          status: 'failed',
          output: { text: 'Log', truncated: true }
        }),
        tool('command', { target: 'npm test', status: 'running' }),
        tool('file', { target: 'a.ts' }),
        tool('file', { target: 'a.ts' }),
        tool('file', { target: 'proposal.ts', status: 'declined' }),
        tool('read', { target: 'data.txt' }),
        event({ kind: 'text-delta', text: 'Antwort' }),
        event({ kind: 'completed' })
      ]
    },
    {
      commandId: 'second',
      prompt: 'Privat',
      events: [
        tool('command', {}),
        tool('file', { target: 'intern.ts' }),
        event({ kind: 'text-delta', text: 'Privat' }),
        event({ kind: 'completed' })
      ]
    }
  ]
  const snapshot = {
    sessionId,
    providerId: 'agent',
    accountId: 'user',
    threadId: 'thread',
    sequence: count,
    lastRun: null,
    phase: 'free'
  }
  const entry: NativeEntry = {
    kind: 'native',
    cwd,
    environment: cwd,
    parentLink: parse(parentLink, { sessionId: parent, kind: 'task', id: 'first' }),
    conversation: parse(conversation, { history, snapshot })
  }
  return { entry, query: { sessionId: entry.conversation.snapshot.sessionId, scope: 'turn' as const } }
}
it('gibt nur abgeschlossene Befehle der ausgewählten Runde als Nachweis frei', () => {
  const { entry, query } = setup()
  const first = collectEvidence(entry, { ...query, commandId: 'first' }, [], false)
  expect(first.items).toMatchObject([{ kind: 'check', label: 'npm test', text: 'failed\n1\nLog', partial: true }])
  expect(collectEvidence(entry, query, [], false).items).toMatchObject([{ label: 'check', text: 'completed' }])
  expect(collectEvidence(entry, { ...query, commandId: 'missing' }, [], false).items).toEqual([])
  expect(collectEvidence(entry, { ...query, scope: 'session' }, [], true)).toMatchObject({
    partial: true,
    items: [{ label: 'check' }, ...first.items]
  })
})
it('berichtet nur die beauftragte Aktivität und eindeutige abgeschlossene Dateiänderungen', () => {
  const { entry } = setup()
  expect(member(entry)).toMatchObject({ activity: 'data.txt', state: 'completed', files: ['a.ts'], result: 'Antwort' })
  entry.parentLink!.id = 'second'
  expect(member(entry)).toMatchObject({ files: ['intern.ts'], result: 'Privat' })
  entry.parentLink!.kind = 'automation'
  expect(member(entry)).toBeUndefined()
})
