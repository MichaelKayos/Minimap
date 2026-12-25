import { it, expect } from 'vitest'
import { parse } from 'valibot'
import { nativeMessage } from '@src/shared/sessions/native-provider'
import { nativeHistoryEntry } from '@src/main/ports/native-history'
import { readTurns } from '@src/main/ipc/plugins/harness-details/turns'
import { retainTimings } from '@src/main/sessions/native-store'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'
import { harnessDetailsMain } from '@src/main/ipc/plugins/harness-details'
import { harnessDetails } from '@src/shared/contract/harness-details'
import { nativeEvent } from '@src/shared/sessions/native-session'
import { nativeAppData, testSessions } from '@tests/fakes/native-app-data'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { jsonNativeHistory } from '@src/main/adapters/app-data/native-history'
import { attachEvidence } from '@src/main/ipc/plugins/harness-details/evidence'
const sessionId = 'b26ed63f-8ae6-4daa-9320-9e234eacb754'
function entry(id: string, count: number) {
  return parse(nativeHistoryEntry, {
    kind: 'native',
    cwd: '/tmp',
    environment: '/tmp',
    conversation: {
      snapshot: {
        sessionId: id,
        phase: 'free',
        providerId: 'test',
        accountId: 'user',
        threadId: 'thread',
        sequence: 0,
        lastRun: null
      },
      history: Array.from({ length: count }, (_, i) => ({
        commandId: String(i),
        prompt: 'Text ' + i,
        promptPrefix: 'Plan',
        events: [],
        ...(i && { submittedAt: i })
      }))
    }
  })
}
it('bindet Prüfdaten an Session, Revision und Fenster und überträgt nur die maskierten Blöcke', async () => {
  const item = entry(sessionId, 1)
  const turn = item.conversation.history[0]!
  turn.events.push(
    parse(nativeEvent, {
      sessionId,
      runId: 'demo',
      sequence: 1,
      kind: 'tool',
      tool: { actionId: 'one', action: 'file', target: 'a.ts', status: 'completed', provenance: 'provider' }
    })
  )
  let folder = '/tmp'
  let reads = 0
  let move = false
  const evidence = async (id: string, revision: number) => {
    expect([id, revision]).toEqual(['0', 1])
    reads++
    if (move) folder = '/other'
    return {
      partial: false,
      files: [
        {
          entry: 'a.ts',
          origin: 'agent',
          sequence: 1,
          before: 'privat',
          after: 'privat',
          hunks: [{ start: 1, removed: ['alt'], added: ['token=vertraulich'] }]
        }
      ]
    }
  }
  const core = {
    settings: { get: () => ({ global: [], projects: [] }) },
    registry: { environmentOf: () => ({ path: folder }) },
    nativeSessions: {
      relations: () => ({ value: [item] }),
      retainRunLogs: () => ({ dispose() {} }),
      find: () => ({ value: { evidence } })
    }
  }
  const route = routeHarness((router) => harnessDetailsMain.routes(router, { core, own: () => {} } as never))
  const read = (rowsOnly: boolean) => route.call(harnessDetails.turns, { rowsOnly }, fakePage(1))
  expect((await read(true))?.detail).toBeNull()
  expect(reads).toBe(0)
  const snapshot = await read(false)
  expect(snapshot?.detail?.changes).toMatchObject([
    { path: 'a.ts', verified: true, added: 1, removed: 1, patch: '@@ 1 @@\n- alt\n+ token=•••' }
  ])
  expect(JSON.stringify(snapshot)).not.toMatch(/privat|vertraulich/)
  move = true
  expect(await read(false)).toBeNull()
})
it('liest nach Neustart den ältesten Diff nur zur passenden Datei und Folgenummer', async () => {
  const item = entry(sessionId, 105)
  const data = nativeAppData()
  item.conversation.snapshot.sequence = 3
  const event = parse(nativeEvent, {
    sessionId,
    runId: 'demo',
    sequence: 3,
    kind: 'tool',
    tool: { actionId: 'one', action: 'file', target: 'a.ts', status: 'completed', provenance: 'provider' }
  })
  item.conversation.history[0]!.events = [event]
  const saved = {
    path: 'a.ts',
    sequence: 3,
    verified: true as const,
    patch: '@@ 1 @@\n- alt\n+ neu',
    added: 1,
    removed: 1,
    clipped: false
  }
  item.verifiedDiffs = [{ commandId: '0', files: [saved] }]
  expect(jsonNativeHistory(data).replace([item])).toEqual({ value: true })
  const registry = testSessions(data, fakeNativeProvider(), fakeNativeFolders())
  const found = registry.relations(item.environment)
  if ('reason' in found) throw Error(found.reason)
  async function inspect() {
    const turn = readTurns([foundEntry], { session: sessionId, through: 1 }).detail!
    await attachEvidence(registry, item.environment, [foundEntry], turn)
    return turn
  }
  const foundEntry = found.value[0]!
  expect(await inspect()).toMatchObject({ archivedDiffs: 1, changes: [saved] })
  for (const change of [{ sequence: 2 }, { path: 'b.ts' }]) {
    foundEntry.verifiedDiffs = [{ commandId: '0', files: [{ ...saved, ...change }] }]
    expect(await inspect()).toMatchObject({ archivedDiffs: 0, changes: [{ patch: '', verified: false }] })
  }
  foundEntry.verifiedDiffs = [{ commandId: '1', files: [saved] }]
  expect(await inspect()).toMatchObject({ archivedDiffs: 0, changes: [{ patch: '', verified: false }] })
  registry.dispose()
})
it('lädt nur den angeforderten Zug, auch bei gleicher Befehlskennung in anderen Sessions', () => {
  const a = entry(sessionId, 102)
  a.conversation.history.at(-1)!.references = parse(nativeMessage.references, [
    { kind: 'lines', entry: 'code.ts', from: 2, to: 5 },
    { kind: 'file', entry: 'README.md' },
    { kind: 'quote', text: 'privat' }
  ])
  const b = entry('b26ed63f-8ae6-4daa-9320-9e234eacb755', 2)
  const result = readTurns([a, b], {})
  expect(result.rows).toHaveLength(100)
  expect(result.more).toBe(true)
  expect(result.detail).toMatchObject({ prompt: 'Text 101', prefix: 'Plan' })
  expect(result.detail?.references).toEqual(['code.ts · 2–5', 'README.md', 'quote'])
  expect(result.rows[0]).not.toHaveProperty('prompt')
  expect(readTurns([a], { rowsOnly: true })).toMatchObject({ detail: null, more: true })
  const first = readTurns([a, b], { session: sessionId, through: 2 })
  expect(first.rows.map((row) => row.ordinal)).toEqual([2, 1])
  expect(first.more).toBe(false)
  expect(readTurns([a], { session: sessionId, through: 2, key: first.rows[1]!.key }).detail?.prompt).toBe('Text 0')
  const key = result.rows[2]!.key
  expect(readTurns([a], { key }).detail?.ordinal).toBe(100)
  expect(readTurns([b], { key }).detail).toBeNull()
  expect(readTurns([a, b], { session: b.conversation.snapshot.sessionId }).rows.at(-1)?.at).toBeNull()
  b.archived = true
  expect(readTurns([b], {}).rows).toHaveLength(0)
})
it('behält ausdrücklich gespeicherte Messungen auch nach Neustart und Ausschalten', () => {
  const a = entry(sessionId, 101)
  a.conversation.history[0]!.observed = { '1': 123 }
  const copy = () => parse(nativeHistoryEntry, JSON.parse(JSON.stringify(a)))
  const limited = retainTimings(copy(), false)
  expect(limited.conversation.history[0]!.observed).toBeUndefined()
  expect(limited.conversation.history[0]!.prompt).toBe('Text 0')
  retainTimings(a, true)
  const again = retainTimings(copy(), false)
  expect(again.conversation.history[0]!.observed).toEqual({ '1': 123 })
})
