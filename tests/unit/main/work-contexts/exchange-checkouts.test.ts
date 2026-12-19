import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createWorkContexts, type WorkContexts } from '@src/main/work-contexts'
import type { WorkContextStore } from '@src/main/ports/work-context-store'
import type { ExchangeSelection } from '@src/shared/work-contexts/exchange'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

// Export in echte Arbeitskopien mit dem echten Dateiadapter (Ticket 67): ein Worktree, der nicht der Ordner
// des Fensters ist, ein fehlender Ordner `.minimap`, ein Verweis nach draußen und eine fremde Bindung.

const run = promisify(execFile)
const git = async (cwd: string, ...args: string[]) =>
  (
    await run('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', ...args], {
      cwd,
      windowsHide: true
    })
  ).stdout.trim()
const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}
const all: ExchangeSelection = { sections: ['requirements'], derivations: [] }

describe('Export in echte Arbeitskopien (Ticket 67)', { timeout: 30_000 }, () => {
  let root: string
  let store: WorkContextStore
  let contexts: WorkContexts
  let id: string
  const at = (...parts: string[]) => join(root, ...parts)
  const checkoutOf = async (path: string) =>
    valueOf(await contexts.assignments(at('main'))).find((pair) => pair.path === path)?.checkoutId ?? ''

  beforeEach(async () => {
    // Unter Windows kann `tmpdir()` ein Kurzname sein; die Zuordnung trägt den echten Pfad.
    root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-austausch-')))
    await mkdir(at('main'), { recursive: true })
    await git(at('main'), 'init', '--quiet', '--initial-branch=main')
    await git(at('main'), 'commit', '--quiet', '--allow-empty', '-m', 'start')
    await git(at('main'), 'worktree', 'add', '--quiet', '-b', 'feature/export', at('wt'))
    store = memoryWorkContextStore()
    contexts = createWorkContexts(store, nodeGitFiles, Date.now, environmentFiles)
    const created = await contexts.as({ kind: 'user' }).create(at('main'), {
      operationId: crypto.randomUUID(),
      title: 'Export',
      entries: [{ id: crypto.randomUUID(), section: 'requirements', text: 'Export sicher machen' }],
      provenance: { origin: 'user' }
    })
    id = valueOf(created).id
    valueOf(
      await contexts.setSectionRight(at('main'), id, {
        section: 'requirements',
        role: 'read',
        confirm: false,
        export: true
      })
    )
    valueOf(await contexts.assign(at('main'), id, at('main')))
    valueOf(await contexts.assign(at('main'), id, at('wt')))
  })
  afterEach(async () => {
    await store.close()
    await rm(root, { force: true, recursive: true })
  })

  it('legt `.minimap` im gewählten Worktree an, schreibt nur dort und staget nichts', async () => {
    const checkout = await checkoutOf(at('wt'))
    const head = await git(at('wt'), 'rev-parse', 'HEAD')
    const shown = valueOf(await contexts.exportPreview(at('main'), id, checkout, all))
    expect(shown.state).toBe('new')
    expect(await readdir(at('wt'))).not.toContain('.minimap')
    const written = valueOf(await contexts.exportWrite(at('main'), id, checkout, all, shown.expect))
    expect(written).toMatchObject({ kind: 'written' })
    const text = await readFile(at('wt', '.minimap', 'contexts', `${id}.md`), 'utf8')
    expect(text).toContain('Export sicher machen')
    expect(text).not.toContain(root)
    expect(await readdir(at('main'))).not.toContain('.minimap')
    expect(await git(at('wt'), 'status', '--porcelain')).toBe('?? .minimap/')
    expect(await git(at('wt'), 'rev-parse', 'HEAD')).toBe(head)
    // Die Datei gilt danach als eigene Fassung, nicht als Verweis oder fremde Datei.
    expect(valueOf(await contexts.exportPreview(at('main'), id, checkout, all)).state).toBe('same')
  })

  it('schützt einen Ordner `.minimap`, der als Verweis nach draußen zeigt', async () => {
    await mkdir(at('draussen', 'contexts'), { recursive: true })
    await symlink(at('draussen'), at('wt', '.minimap'), 'junction')
    const checkout = await checkoutOf(at('wt'))
    const shown = valueOf(await contexts.exportPreview(at('main'), id, checkout, all))
    expect(shown).toMatchObject({ state: 'protected', cause: 'link' })
    const written = valueOf(await contexts.exportWrite(at('main'), id, checkout, all, shown.expect))
    expect(written).toEqual({ kind: 'stopped', cause: 'protected' })
    expect(await readdir(at('draussen', 'contexts'))).toEqual([])
  })

  it('bricht ab, wenn die Bestätigung die Bindung einer anderen Arbeitskopie trägt', async () => {
    const shown = valueOf(await contexts.exportPreview(at('main'), id, await checkoutOf(at('main')), all))
    const written = valueOf(await contexts.exportWrite(at('main'), id, await checkoutOf(at('wt')), all, shown.expect))
    expect(written).toEqual({ kind: 'stopped', cause: 'target' })
    expect(await readdir(at('wt'))).not.toContain('.minimap')
  })
})
