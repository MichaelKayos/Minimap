import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { createWorkContexts, type WorkContexts } from '@src/main/work-contexts'
import type { WorkContextStore } from '@src/main/ports/work-context-store'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

const run = promisify(execFile)
const git = async (cwd: string, ...args: string[]) =>
  (
    await run('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', ...args], {
      cwd,
      windowsHide: true
    })
  ).stdout.trim()
const draft = (title: string) => ({
  operationId: crypto.randomUUID(),
  title,
  entries: [],
  provenance: { origin: 'user' } as const
})
const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}

describe('Zuordnung an echten Arbeitskopien (Ticket 75)', { timeout: 30_000 }, () => {
  let root: string
  let store: WorkContextStore
  let contexts: WorkContexts
  const at = (...parts: string[]) => join(root, ...parts)
  async function repo(name: string) {
    await mkdir(at(name), { recursive: true })
    await git(at(name), 'init', '--quiet', '--initial-branch=main')
    await git(at(name), 'commit', '--quiet', '--allow-empty', '-m', 'start')
  }
  /** Was Git über die Arbeitskopie weiß: Branch, offene Änderungen, Worktrees und Dateien. */
  const gitState = async (path: string) => ({
    branch: await git(path, 'branch', '--show-current'),
    status: await git(path, 'status', '--porcelain'),
    worktrees: await git(path, 'worktree', 'list', '--porcelain'),
    files: (await readdir(path)).sort()
  })
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'minimap-zuordnung-'))
    await repo('main')
    await git(at('main'), 'worktree', 'add', '--quiet', '-b', 'feature/git-panel', at('wt'))
    store = memoryWorkContextStore()
    contexts = createWorkContexts(store, nodeGitFiles)
  })
  afterEach(async () => {
    await store.close()
    await rm(root, { force: true, recursive: true })
  })

  it('findet Stände mit, ohne und mit mehreren Arbeitskopien, ohne Git oder Stand zu verändern', async () => {
    const user = contexts.as({ kind: 'user' })
    const a = valueOf(await user.create(at('main'), draft('A')))
    const b = valueOf(await user.create(at('main'), draft('B')))
    valueOf(await user.create(at('main'), draft('Ohne Worktree')))
    const before = { main: await gitState(at('main')), wt: await gitState(at('wt')) }
    valueOf(await contexts.assign(at('main'), a.id, at('main')))
    valueOf(await contexts.assign(at('main'), a.id, at('wt')))
    valueOf(await contexts.assign(at('main'), b.id, at('wt')))
    const pairs = valueOf(await contexts.assignments(at('main')))
    expect(pairs.map((pair) => [pair.title, pair.status, pair.here])).toEqual([
      ['A', 'present', true],
      ['A', 'present', false],
      ['B', 'present', false]
    ])
    // Aus dem Worktree gesehen ist er selbst die Kopie des Fensters.
    expect(valueOf(await contexts.assignments(at('wt'))).map((pair) => pair.here)).toEqual([false, true, true])
    expect({ main: await gitState(at('main')), wt: await gitState(at('wt')) }).toEqual(before)
    expect(valueOf(await user.read(at('main'), a.id))).toMatchObject({ revision: 1, state: 'active' })
  })

  it('lehnt einen Ordner eines anderen Repositorys ab, ohne ihn zu binden', async () => {
    await repo('fremd')
    const { id } = valueOf(await contexts.as({ kind: 'user' }).create(at('main'), draft('A')))
    const bind = vi.spyOn(store, 'bind')
    expect(await contexts.assign(at('main'), id, at('fremd'))).toEqual({ reason: 'invalid' })
    // Nur der Ordner des Fensters wird gebunden, der fremde nie.
    expect(bind.mock.calls.map(([facts]) => 'path' in facts && facts.path)).not.toContain(
      expect.stringContaining('fremd')
    )
    expect(await contexts.assign(at('main'), id, at('fehlt'))).toEqual({ reason: 'unavailable' })
    expect(valueOf(await contexts.assignments(at('main')))).toEqual([])
  })

  it('zeigt nach Entfernen und Wiederbelegen veraltete Verweise, ohne sie zu übertragen', async () => {
    const user = contexts.as({ kind: 'user' })
    const { id } = valueOf(await user.create(at('main'), draft('A')))
    valueOf(await contexts.assign(at('main'), id, at('wt')))
    await git(at('main'), 'worktree', 'remove', '--force', at('wt'))
    expect(valueOf(await contexts.assignments(at('main')))).toEqual([
      expect.objectContaining({ contextId: id, status: 'missing' })
    ])
    // Der Stand bleibt beim Entfernen des Worktrees erhalten.
    expect(valueOf(await user.list(at('main'))).map((item) => item.id)).toEqual([id])
    // Eine neue Kopie am alten Pfad ist ein anderer Ordner: Die Zuordnung geht nicht über.
    await git(at('main'), 'worktree', 'add', '--quiet', '-b', 'neu', at('wt'))
    expect(valueOf(await contexts.assignments(at('main')))).toEqual([
      expect.objectContaining({ contextId: id, status: 'replaced', here: false })
    ])
    expect(await contexts.assign(at('main'), id, at('wt'))).toEqual({ reason: 'relink', cause: 'path-reused' })
  })

  it('behält Arbeitskopie und Zuordnung beim Archivieren und hebt nur die Zuordnung auf', async () => {
    const user = contexts.as({ kind: 'user' })
    const { id } = valueOf(await user.create(at('main'), draft('A')))
    valueOf(await contexts.assign(at('main'), id, at('wt')))
    valueOf(await contexts.setState(at('main'), id, 'archive'))
    const [pair] = valueOf(await contexts.assignments(at('main')))
    expect(pair).toMatchObject({ state: 'archived', status: 'present' })
    valueOf(await contexts.unassign(at('main'), id, pair!.checkoutId))
    expect(valueOf(await contexts.assignments(at('main')))).toEqual([])
    expect(valueOf(await contexts.archive(at('main'))).map((item) => item.id)).toEqual([id])
    expect(await gitState(at('wt'))).toMatchObject({ branch: 'feature/git-panel', status: '' })
  })
})
