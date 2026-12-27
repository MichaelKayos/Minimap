import { it, expect, vi } from 'vitest'
import { parse } from 'valibot'
import { nativeHistoryEntry } from '@src/main/ports/native-history'
import { nativeAppData, testSessions } from '@tests/fakes/native-app-data'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { jsonNativeHistory } from '@src/main/adapters/app-data/native-history'
import { searchTurns } from '@src/main/ipc/plugins/harness-details/search'
import { readTurns } from '@src/main/ipc/plugins/harness-details/turns'
import { attachEvidence } from '@src/main/ipc/plugins/harness-details/evidence'
import { manageLogs } from '@src/main/ipc/plugins/harness-details/storage'
import { defaultPolicy, matching, excluded, type LogRules } from '@src/shared/sessions/log-policy'
import { retentionPlan } from '@src/main/sessions/log-retention'
import { absolutePath } from '@src/shared/brands'
import type { TurnQuery } from '@src/shared/harness/search'
const root = absolutePath('/work')
const first = 'b26ed63f-8ae6-4daa-9320-9e234eacb754'
const second = 'b26ed63f-8ae6-4daa-9320-9e234eacb755'
const query: TurnQuery = { text: '', path: '', session: '', source: 'all', from: null, until: null, offset: 0 }
function fixture(sessionId = first, path = 'src/old.ts', at = 100, previous?: string) {
  const run = { runId: 'demo', sessionId }
  const events = [
    {
      ...run,
      kind: 'tool',
      sequence: 1,
      tool: {
        actionId: 'one',
        action: 'file',
        target: path,
        status: 'completed',
        provenance: 'provider',
        ...(previous && { change: 'renamed', previous })
      }
    },
    { ...run, kind: 'reasoning', sequence: 2, text: 'intern', observedAt: 100 },
    { ...run, kind: 'text-delta', sequence: 3, text: 'Ergeb' },
    { ...run, kind: 'text-delta', sequence: 4, text: 'nis' },
    { ...run, kind: 'usage', sequence: 5, inputTokens: 10, outputTokens: 20, costUSD: 1 }
  ]
  return parse(nativeHistoryEntry, {
    environment: root,
    cwd: root,
    kind: 'native',
    conversation: {
      snapshot: {
        sessionId,
        phase: 'free',
        providerId: 'test',
        threadId: 'thread',
        accountId: 'user',
        sequence: 5,
        lastRun: null
      },
      history: [
        { events, commandId: 'one', submittedAt: at, prompt: 'Änderung' },
        ...Array.from({ length: 110 }, (_, i) => ({
          events: [],
          submittedAt: at + 1 + i,
          commandId: 'q' + i,
          prompt: 'Weitere Frage'
        }))
      ]
    },
    verifiedDiffs: previous
      ? []
      : [
          {
            commandId: 'one',
            files: [{ path, sequence: 1, verified: true, added: 1, removed: 0, patch: '+ Beispiel', clipped: false }]
          }
        ]
  })
}
it('folgt nur gemeldeten Umbenennungen im Projekt und findet den ersten Zug nach Neustart', async () => {
  const data = nativeAppData()
  const foreign = fixture('b26ed63f-8ae6-4daa-9320-9e234eacb756', 'src/new.ts')
  foreign.environment = foreign.cwd = absolutePath('/other')
  jsonNativeHistory(data).replace([fixture(), fixture(second, 'src/new.ts', 300, 'src/old.ts'), foreign])
  const saved = jsonNativeHistory(data).load()
  if ('reason' in saved) throw Error(saved.reason)
  const find = (options: Partial<TurnQuery>) =>
    searchTurns(root, saved.value, { ...query, path: 'src/new.ts', ...options }, defaultPolicy())
  const page = await find({})
  expect(page.hits.map((h) => [h.session, h.ordinal, h.verified])).toEqual([
    [second, 1, false],
    [first, 1, true]
  ])
  expect(JSON.stringify(page)).not.toContain('Beispiel')
  expect((await find({ source: 'diff', text: 'beispiel', session: first, until: 101 })).total).toBe(1)
  expect((await find({ source: 'input', text: 'änderung', from: 101 })).total).toBe(1)
  expect((await find({ source: 'output', text: 'ERGEBNIS', session: first })).total).toBe(1)
  expect((await find({ text: 'intern' })).total).toBe(0)
  expect((await find({ path: 'old.ts' })).total).toBe(0)
  expect((await find({ path: '', text: 'Frage', offset: 200 })).hits).toHaveLength(20)
  expect(
    (
      await searchTurns(
        root,
        [fixture(), fixture(second, 'src/new.ts', 300)],
        { ...query, path: 'src/new.ts' },
        defaultPolicy()
      )
    ).total
  ).toBe(1)
})
it('wendet globale Regeln auf beide Namen und Windows-Schreibweisen an', async () => {
  const policy = { ...defaultPolicy(), global: ['*.env', 'secrets/*'], patterns: ['src/old.ts'] }
  expect(matching(policy, 'SRC\\OLD.ts', 'SECRETS\\key')).toEqual({ local: ['src/old.ts'], global: ['secrets/*'] })
  expect(excluded(policy, './nested/.env')).toBe(true)
  expect(excluded(policy, 'secrets-more/a')).toBe(false)
  expect((await searchTurns(root, [fixture()], { ...query, text: 'Beispiel' }, policy)).total).toBe(0)
  expect(retentionPlan([fixture()], policy, [], 500).rows[0]).toMatchObject({ path: null, cause: 'rule' })
})
it('grenzt Speicher nach Alter und Größe ein und nennt die betroffenen Sessions', () => {
  const entries = [fixture(), fixture(second, 'src/new.ts', 200)]
  const all = retentionPlan(entries, defaultPolicy(), [], 1000)
  const plan = retentionPlan(entries, { ...defaultPolicy(), bytes: all.rows[1]!.bytes }, [], 1000)
  expect(plan.rows.map((r) => r.cause)).toEqual(['size', null])
  expect(plan.release).toEqual(all.rows[0]!.bytes)
  expect(retentionPlan(entries, { ...defaultPolicy(), days: 1 }, [], 86400150).rows.map((r) => r.cause)).toEqual([
    'age',
    null
  ])
})
it('verwirft veraltete Vorschauen und rollt Speicherfehler zurück, ohne den Chat zu löschen', async () => {
  const data = nativeAppData()
  const history = jsonNativeHistory(data)
  history.replace([fixture(), fixture(second, 'src/new.ts')])
  const registry = testSessions(data, fakeNativeProvider(), fakeNativeFolders())
  const entries = registry.relations(root)
  if ('reason' in entries) throw Error(entries.reason)
  let rules: LogRules = { global: [], projects: [] }
  const core = {
    nativeSessions: registry,
    settings: {
      get: () => rules,
      set: (_: string, next: LogRules) => {
        rules = next
      }
    }
  }
  const input = { policy: defaultPolicy(), selected: [first + '/1'], confirm: null }
  const preview = manageLogs({ ...core, settings: core.settings as never }, entries.value, root, input)
  if ('reason' in preview) throw Error(preview.reason)
  const confirm = { ...input, confirm: preview.value.version }
  const apply = () => manageLogs({ ...core, settings: core.settings as never }, entries.value, root, confirm)
  expect(entries.value[0]!.verifiedDiffs).toHaveLength(1)
  vi.spyOn(registry, 'logBusy').mockReturnValueOnce(true)
  expect(apply()).toEqual({ reason: 'busy' })
  vi.spyOn(registry, 'saveLinks').mockReturnValueOnce({ reason: 'storage' })
  expect(apply()).toEqual({ reason: 'storage' })
  expect(entries.value[0]!.verifiedDiffs).toHaveLength(1)
  expect(
    manageLogs({ ...core, settings: core.settings as never }, entries.value, root, { ...confirm, selected: [] })
  ).toEqual({ reason: 'stale' })
  expect(apply()).toHaveProperty('value')
  registry.saveLinks()
  registry.dispose()
  const next = testSessions(data, fakeNativeProvider(), fakeNativeFolders())
  const after = next.relations(root)
  if ('reason' in after) throw Error(after.reason)
  const detail = readTurns(after.value, { session: first, through: 1 }).detail!
  await attachEvidence(next, root, after.value, detail)
  expect(detail).toMatchObject({ omitted: true, changes: [], prompt: 'Änderung', costUSD: 1 })
  expect(
    (await searchTurns(root, after.value, { ...query, text: 'Beispiel' }, defaultPolicy())).hits.map((h) => h.session)
  ).toEqual([second])
  next.dispose()
})
