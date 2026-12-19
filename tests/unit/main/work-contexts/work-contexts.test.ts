import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { createWorkContexts } from '@src/main/work-contexts'
import { checkoutFacts } from '@src/main/work-contexts/checkout-facts'
import type { WorkContextStore } from '@src/main/ports/work-context-store'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

const run = promisify(execFile)
const git = (cwd: string, ...args: string[]) =>
  run('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', ...args], { cwd, windowsHide: true })
const entry = { id: '9b2d8a10-6f0e-4c3a-8d61-3a1f9e7c2b40', section: 'notes', text: 'Inhalt' }
/** Je Aufruf ein eigener Vorgang. */
const draft = () => ({
  operationId: crypto.randomUUID(),
  title: 'Gemeinsamer Stand',
  entries: [entry],
  provenance: { origin: 'user' } as const
})

/** Alle Einträge unter `root`, auch in `.git`, sortiert. */
async function listing(root: string): Promise<string[]> {
  return (await readdir(root, { recursive: true })).sort()
}

describe('Arbeitsstände an echten Arbeitskopien', { timeout: 30_000 }, () => {
  let root: string
  let store: WorkContextStore
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'minimap-projekt-'))
    await mkdir(join(root, 'main'))
    await git(join(root, 'main'), 'init', '--quiet')
    await git(join(root, 'main'), 'commit', '--allow-empty', '--quiet', '-m', 'start')
    store = memoryWorkContextStore()
  })
  afterEach(async () => {
    await store.close()
    await rm(root, { force: true, recursive: true })
  })
  const at = (...parts: string[]) => join(root, ...parts)

  it('teilt den Bestand zwischen Hauptcheckout und verknüpftem Worktree, trennt Klone und schreibt nichts ins Projekt', async () => {
    await git(at('main'), 'worktree', 'add', '--quiet', at('wt'))
    await git(root, 'clone', '--quiet', '--no-local', at('main'), at('klon'))
    await mkdir(at('ordner'))
    const before = await Promise.all(['main', 'wt', 'klon', 'ordner'].map((name) => listing(at(name))))
    const contexts = createWorkContexts(store, nodeGitFiles).as({ kind: 'user' })
    const created = await contexts.create(at('wt'), draft())
    if (!('value' in created)) throw new Error(created.reason)
    expect(await contexts.read(at('main'), created.value.id)).toEqual(created)
    expect(await contexts.list(at('main'))).toMatchObject({ value: [{ id: created.value.id }] })
    expect(await contexts.list(at('klon'))).toEqual({ value: [] })
    expect(await contexts.read(at('klon'), created.value.id)).toEqual({ reason: 'not-found' })
    const sameName = await contexts.create(at('klon'), draft())
    expect(sameName).toMatchObject({ value: { title: 'Gemeinsamer Stand' } })
    expect('value' in sameName && sameName.value.id).not.toBe(created.value.id)
    expect(await contexts.create(at('ordner'), draft())).toMatchObject({ value: { revision: 1 } })
    const change = {
      operationId: crypto.randomUUID(),
      base: 1,
      changes: [{ kind: 'edit' as const, id: entry.id, text: 'weiter' }],
      provenance: { origin: 'user' } as const
    }
    expect(await contexts.update(at('main'), created.value.id, change)).toMatchObject({
      value: { revision: 2, entries: [{ text: 'weiter' }] }
    })
    expect(await contexts.history(at('wt'), created.value.id)).toMatchObject({
      value: [{ revision: 1 }, { revision: 2 }]
    })
    expect(await contexts.revision(at('wt'), created.value.id, 1)).toMatchObject({ value: { entries: [entry] } })
    const saved = { id: crypto.randomUUID(), base: 2, operationId: crypto.randomUUID(), changes: [] }
    expect(await contexts.saveDraft(at('wt'), created.value.id, saved)).toMatchObject({ value: saved })
    expect(await contexts.drafts(at('main'), created.value.id)).toMatchObject({ value: [saved] })
    expect(await contexts.discardDraft(at('main'), created.value.id, saved.id)).toEqual({ value: true })
    expect(await Promise.all(['main', 'wt', 'klon', 'ordner'].map((name) => listing(at(name))))).toEqual(before)
  })
  it('liest den gemeinsamen Git-Ordner verknüpfter Worktrees aus commondir', async () => {
    await git(at('main'), 'worktree', 'add', '--quiet', at('wt'))
    const main = await checkoutFacts(at('main'), nodeGitFiles)
    const linked = await checkoutFacts(join(at('wt'), '.'), nodeGitFiles)
    expect(main).toMatchObject({ kind: 'git' })
    expect(linked).toMatchObject({ kind: 'git', anchor: main && 'anchor' in main ? main.anchor : '' })
    expect(linked && 'folder' in linked && main && 'folder' in main && linked.folder !== main.folder).toBe(true)
  })
  it('verbindet einen umgezogenen Ordner und einen neuen Klon am alten Pfad nicht automatisch', async () => {
    const contexts = createWorkContexts(store, nodeGitFiles).as({ kind: 'user' })
    expect(await contexts.create(at('main'), draft())).toMatchObject({ value: { revision: 1 } })
    await rename(at('main'), at('umgezogen'))
    expect(await contexts.list(at('umgezogen'))).toEqual({ reason: 'relink', cause: 'moved' })
    await git(root, 'clone', '--quiet', '--no-local', at('umgezogen'), at('main'))
    expect(await contexts.list(at('main'))).toEqual({ reason: 'relink', cause: 'path-reused' })
    // Offen: Ein gebundener Ordner ohne Repository, der später `git init` erhält, gilt ebenso als unklar.
    await mkdir(at('ordner'))
    expect(await contexts.list(at('ordner'))).toEqual({ value: [] })
    await git(at('ordner'), 'init', '--quiet')
    expect(await contexts.list(at('ordner'))).toEqual({ reason: 'relink', cause: 'path-reused' })
  })
  it('meldet einen fehlenden Ordner und einen unlesbaren Git-Verweis', async () => {
    const contexts = createWorkContexts(store, nodeGitFiles).as({ kind: 'user' })
    expect(await contexts.list(at('fehlt'))).toEqual({ reason: 'unavailable' })
    await mkdir(at('kaputt'))
    await writeFile(at('kaputt', '.git'), 'gitdir: ' + at('gibt-es-nicht'))
    expect(await contexts.list(at('kaputt'))).toEqual({ reason: 'relink', cause: 'unreadable' })
    await writeFile(at('kaputt', '.git'), 'kein verweis')
    expect(await checkoutFacts(at('kaputt'), nodeGitFiles)).toEqual({ kind: 'unreadable' })
  })
  it('gibt Ablehnungen des Bestands unverändert weiter', async () => {
    await store.close()
    const contexts = createWorkContexts(store, nodeGitFiles)
    expect(await contexts.as({ kind: 'user' }).list(at('main'))).toEqual({ reason: 'storage' })
    contexts.dispose()
  })
})
