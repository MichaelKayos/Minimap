import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { createWorkContexts, type WorkContexts } from '@src/main/work-contexts'
import type { WorkContextStore } from '@src/main/ports/work-context-store'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

const run = promisify(execFile)
const git = (cwd: string, ...args: string[]) =>
  run('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', ...args], { cwd, windowsHide: true })
const ticket = '.scratch/bereich/issues/01-ticket.md'
const draft = () => ({
  operationId: crypto.randomUUID(),
  title: 'Stand',
  entries: [],
  provenance: { origin: 'user' } as const
})
const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}

describe('Verknüpfungen und Lebenszyklus an echten Arbeitskopien (Ticket 57)', { timeout: 30_000 }, () => {
  let root: string
  let store: WorkContextStore
  let contexts: WorkContexts
  const at = (...parts: string[]) => join(root, ...parts)
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'minimap-lebenszyklus-'))
    await mkdir(at('main', '.scratch', 'bereich', 'issues'), { recursive: true })
    await git(at('main'), 'init', '--quiet', '--initial-branch=main')
    await writeFile(at('main', ...ticket.split('/')), '# Ticket\n')
    await git(at('main'), 'add', '.')
    await git(at('main'), 'commit', '--quiet', '-m', 'start')
    store = memoryWorkContextStore()
    contexts = createWorkContexts(store, nodeGitFiles)
  })
  afterEach(async () => {
    await store.close()
    await rm(root, { force: true, recursive: true })
  })

  it('kennzeichnet geänderte und fehlende Dateien und übernimmt die heutige Fassung erst ausdrücklich', async () => {
    const { id } = valueOf(await contexts.as({ kind: 'user' }).create(at('main'), draft()))
    const linked = valueOf(await contexts.link(at('main'), id, { kind: 'ticket', ref: ticket }))
    expect(linked).toMatchObject({ status: 'current', here: true })
    valueOf(await contexts.link(at('main'), id, { kind: 'feature', ref: '.scratch/bereich' }))
    valueOf(await contexts.link(at('main'), id, { kind: 'branch', ref: 'main' }))
    expect(await contexts.link(at('main'), id, { kind: 'file', ref: 'fehlt.md' })).toEqual({ reason: 'not-found' })
    await writeFile(at('main', ...ticket.split('/')), '# Ticket\n\nGeändert\n')
    expect(valueOf(await contexts.links(at('main'), id)).map((link) => link.status)).toEqual([
      'changed',
      'current',
      'current'
    ])
    expect(valueOf(await contexts.confirmLink(at('main'), id, linked.id))).toMatchObject({ status: 'current' })
    await rm(at('main', '.scratch'), { recursive: true })
    expect(valueOf(await contexts.links(at('main'), id)).map((link) => link.status)).toEqual([
      'missing',
      'missing',
      'current'
    ])
  })

  it('löscht beim Branchwechsel und beim Entfernen eines Worktrees keinen Stand und keine Verknüpfung', async () => {
    await git(at('main'), 'worktree', 'add', '--quiet', '-b', 'feature/x', at('wt'))
    const user = contexts.as({ kind: 'user' })
    const { id } = valueOf(await user.create(at('wt'), draft()))
    valueOf(await contexts.link(at('wt'), id, { kind: 'branch', ref: 'feature/x' }))
    valueOf(await contexts.link(at('wt'), id, { kind: 'ticket', ref: ticket }))
    await git(at('main'), 'switch', '--quiet', '-c', 'anderer')
    await git(at('main'), 'worktree', 'remove', '--force', at('wt'))
    await git(at('main'), 'branch', '--quiet', '-D', 'feature/x')
    expect(valueOf(await user.list(at('main'))).map((item) => item.id)).toEqual([id])
    const links = valueOf(await contexts.links(at('main'), id))
    expect(links.map((link) => [link.ref, link.status, link.here])).toEqual([
      ['feature/x', 'missing', false],
      [ticket, 'current', false]
    ])
  })

  it('beendet beim Pausieren nichts und ordnet einen umgezogenen Ordner nur ausdrücklich neu zu', async () => {
    const user = contexts.as({ kind: 'user' })
    const { id } = valueOf(await user.create(at('main'), draft()))
    expect(valueOf(await contexts.setState(at('main'), id, 'pause'))).toMatchObject({ state: 'paused' })
    await rename(at('main'), at('umgezogen'))
    expect(await user.list(at('umgezogen'))).toEqual({ reason: 'relink', cause: 'moved' })
    const choices = valueOf(await contexts.relinkChoices(at('umgezogen')))
    expect(choices).toMatchObject({ cause: 'moved', projects: [{ contexts: 1, suggested: true }] })
    expect(
      await contexts.relink(at('umgezogen'), { kind: 'project', projectId: choices.projects[0]!.projectId })
    ).toEqual({ value: true })
    expect(valueOf(await user.list(at('umgezogen')))).toMatchObject([{ id, state: 'paused' }])
    expect(await contexts.relinkChoices(at('umgezogen'))).toEqual({ reason: 'stale' })
  })
})
