import { it, expect, vi } from 'vitest'
import { mkdtemp, rm, writeFile, readFile, realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parse } from 'valibot'
import { absolutePath, entryPath } from '@src/shared/brands'
import { nativeSnapshot, nativeEvent } from '@src/shared/sessions/native-session'
import { nativeChanges } from '@src/main/sessions/native-changes'
import { fileEvidence } from '@src/main/sessions/native-review'
import { changeHunks, selectedText } from '@src/main/sessions/change-hunks'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import type { NativeIndex } from '@src/main/ports/native-index'
import type { NativeEntry } from '@src/main/sessions/native-store'

const path = entryPath('demo.txt')
const original = 'manuell\nalt\nbleibt\nalt\n'
const changed = 'manuell\nneu\nbleibt\nneu\n'
async function setup(cleanup: (fn: () => Promise<void>) => void) {
  const cwd = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-stand-'))))
  cleanup(() => rm(cwd, { recursive: true, force: true }))
  const snapshot = parse(nativeSnapshot, {
    sessionId: '027b2e9a-bffc-4d8c-89e2-10665685212b',
    providerId: 'fake',
    accountId: 'user',
    threadId: 'thread',
    sequence: 4,
    lastRun: null,
    phase: 'free'
  })
  const { sessionId } = snapshot
  const source = join(cwd, path)
  const event = parse(nativeEvent, {
    sessionId,
    runId: 'one',
    sequence: 3,
    kind: 'tool',
    tool: {
      actionId: 'one',
      action: 'file',
      target: path,
      status: 'completed',
      provenance: 'provider',
      diff: { base: null, coverage: 'unknown', text: '@@ -2 +2 @@\n-alt\n+neu\n@@ -4 +4 @@\n-alt\n+neu' }
    }
  })
  const history = [{ commandId: 'one', prompt: 'Test', events: [event] }]
  const entry: NativeEntry = { kind: 'native', cwd, environment: cwd, conversation: { snapshot, history } }
  const dispose = vi.fn()
  const blocked = vi.fn(() => false)
  const apply = vi.fn<NativeIndex['apply']>().mockResolvedValue(true)
  const index: NativeIndex = {
    clean: async (_cwd, _path, raw) => raw,
    list: async () => ({ files: [{ entry: path, staged: false, added: false, deleted: false }], partial: false }),
    read: async () => original,
    apply
  }
  const engine = nativeChanges(entry, environmentFiles, index, async () => ({ value: { dispose } }), blocked)
  const query = { sessionId, scope: 'turn' as const, commandId: 'one' }
  async function list(scope: 'turn' | 'session' | 'worktree' = 'turn') {
    const result = await engine.changes({ ...query, scope })
    if ('reason' in result) throw Error(result.reason)
    return result.value.files[0]!
  }
  return { cwd, event, history, source, engine, query, list, dispose, apply, blocked, index }
}

it('trennt nicht benachbarte Änderungen und erhält Leerzeilen und abschließenden Zeilenumbruch', () => {
  const changes = changeHunks(original, changed)
  expect(changes).toHaveLength(2)
  expect(selectedText(original, changed, changes, 0, false)).toBe('manuell\nneu\nbleibt\nalt\n')
  expect(selectedText(original, changed, changes, 0, true)).toBe('manuell\nalt\nbleibt\nneu\n')
  expect(changeHunks('a\n', 'a')).toEqual([{ start: 2, removed: [''], added: [] }])
  expect(changeHunks('a', 'a')).toEqual([])
  expect(changeHunks('a\nb', 'x\na\nb\ny')).toHaveLength(2)
  expect(changeHunks(null, 'neu')).toEqual([{ start: 1, added: ['neu'], removed: [] }])
  expect(changeHunks(null, 'neu\n')).toEqual([{ start: 1, added: ['neu'], removed: [] }])
  expect(changeHunks('alt\n', null)).toEqual([{ start: 1, added: [], removed: ['alt'] }])
  expect(changeHunks('X\n'.repeat(800), 'Y\n'.repeat(800))).toHaveLength(1)
})
it('nimmt nur den gewählten Block zurück und sperrt alte Anzeigen und spätere manuelle Änderungen', async ({
  onTestFinished
}) => {
  const { cwd, event, source, engine, query, list, dispose, blocked } = await setup(onTestFinished)
  engine.points.before(fileEvidence(cwd, event)!, original, undefined)
  await writeFile(source, changed)
  engine.points.note(event)
  const item = await list('session')
  expect(item).toMatchObject({ origin: 'agent', actions: ['revert'], before: original, after: changed })
  const input = { ...query, entry: path, version: item.version, action: 'revert' as const, hunk: 1 }
  blocked.mockReturnValueOnce(true)
  expect(await engine.changeFile(input)).toEqual({ reason: 'busy' })
  expect(await engine.changeFile({ ...input, hunk: 4 })).toHaveProperty('reason')
  expect(await engine.changeFile(input)).toEqual({ value: true })
  expect(await readFile(source, 'utf8')).toBe('manuell\nneu\nbleibt\nalt\n')
  expect(await engine.changeFile(input)).toHaveProperty('reason')
  const remaining = await list()
  expect(remaining.hunks).toHaveLength(1)
  expect(await engine.changeFile({ ...input, version: remaining.version, hunk: 0 })).toEqual({ value: true })
  expect(await readFile(source, 'utf8')).toBe(original)
  await writeFile(source, 'eigene Änderungen')
  const trace = await engine.evidence('one', 3)
  expect(trace?.files[0]).toMatchObject({ origin: 'agent', actions: [], before: original, after: changed })
  expect(await engine.evidence('one', 4)).toBeUndefined()
  expect(await engine.evidence('fremd', 3)).toBeUndefined()
  expect((await list()).actions).toEqual([])
  expect(await engine.changeFile(input)).toHaveProperty('reason')
  expect(await readFile(source, 'utf8')).toBe('eigene Änderungen')
  expect(dispose).toHaveBeenCalled()
})
it('prüft Claude-Änderungen und stellt den Stand vor der Freigabe wieder her', async ({ onTestFinished }) => {
  const { cwd, event, source, engine, query, list } = await setup(onTestFinished)
  engine.points.before(fileEvidence(cwd, event)!, original, { operation: 'replaceAll', preview: '- alt\n+ neu' })
  await writeFile(source, changed)
  engine.points.note(event)
  const { version } = await list()
  expect(await engine.changeFile({ ...query, since: true, entry: path, version, action: 'revert' })).toEqual({
    value: true
  })
  expect(await readFile(source, 'utf8')).toBe(original)
})
it('bietet für eine später überschriebene oder unbestätigte Datei kein Rücksetzen an', async ({ onTestFinished }) => {
  const { cwd, event, source, engine, query, list } = await setup(onTestFinished)
  await writeFile(source, 'Benutzer')
  expect(await list()).toMatchObject({ state: 'unavailable', actions: [] })
  engine.points.before(fileEvidence(cwd, event)!, null, { operation: 'write', preview: 'Vorschlag' })
  engine.points.note(event)
  expect(await list()).toMatchObject({ origin: 'mixed', actions: [] })
  expect(await engine.changes({ ...query, since: true, commandId: 'fehlt' })).toMatchObject({ value: { files: [] } })
})
it('prüft Index und Arbeitskopie erneut vor dem Vormerken und nimmt Blöcke einzeln aus dem Index', async ({
  onTestFinished
}) => {
  const { source, engine, query, list, apply, index, cwd } = await setup(onTestFinished)
  await writeFile(source, changed)
  const item = await list('worktree')
  const input = {
    ...query,
    scope: 'worktree' as const,
    entry: path,
    version: item.version,
    action: 'stage' as const,
    hunk: 0
  }
  expect(await engine.changeFile(input)).toEqual({ value: true })
  expect(apply).toHaveBeenCalledWith(cwd, path, original, 'manuell\nneu\nbleibt\nalt\n')
  await writeFile(source, 'anders')
  expect(await engine.changeFile(input)).toHaveProperty('reason')
  index.list = async () => ({ files: [{ entry: path, staged: true, added: false, deleted: false }], partial: true })
  index.read = async (_cwd, _entry, side) => (side === 'head' ? original : changed)
  const staged = await list('worktree')
  expect(await engine.changeFile({ ...input, version: staged.version, action: 'unstage' })).toEqual({ value: true })
  expect(apply).toHaveBeenLastCalledWith(cwd, path, changed, 'manuell\nalt\nbleibt\nneu\n')
  index.list = async () => undefined
  expect(await engine.changes(input)).toEqual({ reason: 'unsupported' })
})
