import { mkdtemp, mkdir, rm, readFile, realpath, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { packageTickets, type PackageSources } from '@src/main/ipc/routes/package-sources'
import { readTicket } from '@src/shared/workflow/markdown'
import { absolutePath, entryPath } from '@src/shared/brands'
import { createPullRequests } from '@src/main/pull-requests'
import { ok, repo } from '@tests/unit/main/pull-requests/repo'

it('übernimmt aus einem alten Arbeitspaket nur bestätigte uncommittete Tickets des konfigurierten Boards', async () => {
  const folder = await realpath(await mkdtemp(join(tmpdir(), 'minimap-workpackage-')))
  try {
    const { root, parts, contextId } = await repo(folder)
    const ticketPath = entryPath('backlog', 'feature', 'issues', '01-neu.md')
    const text = '# Neu\n\n**Status:** ready-for-agent\n'
    await mkdir(join(root, 'backlog/feature/issues'), { recursive: true })
    await writeFile(join(root, ticketPath), text)
    const hash = parts.files.hash.sha256OfText(text)
    const ticket = readTicket(ticketPath, text, hash)!
    const source: PackageSources = {
      ...parts,
      boardConfig: {
        read: (_, defaults) => ({ value: { ...defaults, root: 'backlog' } }),
        save: () => undefined,
        exportEntry: () => ({ value: undefined })
      },
      board: {
        read: async (_, name) => ({
          root: name,
          features: [],
          unreadable: [],
          tickets: name === 'backlog' ? [ticket] : []
        })
      }
    }
    const created = await parts.workContexts.as({ kind: 'user' }).create(root, {
      title: 'Paket',
      purpose: 'package',
      entries: [],
      operationId: crypto.randomUUID(),
      provenance: { origin: 'user' }
    })
    if (!('value' in created)) throw Error(created.reason)
    const id = created.value.id
    const branch = 'minimap/package-test'
    const tree = await parts.git.worktrees.create(root, {
      kind: 'new',
      short: 'a4',
      base: 'main',
      pullRequestBranch: branch
    })
    if (!('path' in tree)) throw Error(tree.reason)
    const target = absolutePath(tree.path)
    expect(await packageTickets(source, root, target, id)).toBeUndefined()
    expect(await parts.workContexts.assign(root, id, target)).toMatchObject({ value: true })
    expect(await packageTickets(source, root, target, contextId)).toBeUndefined()
    expect(await packageTickets(source, root, target, id)).toEqual(new Map())
    expect(await parts.workContexts.link(root, id, { kind: 'ticket', ref: ticketPath })).toHaveProperty('value')
    expect(await packageTickets(source, root, target, id)).toEqual(new Map([[ticketPath, hash]]))
    parts.git.nativeFolders.claimWriter = async () => ({ value: { dispose: vi.fn() } })
    parts.git.workflow.currentBranch = async () => ({ value: branch })
    const service = createPullRequests({
      ...parts,
      packageTickets: (root, target, id) => packageTickets(source, root, target, id)
    })
    const item = ok(
      await service.create(root, {
        title: 'Paket',
        branch,
        base: 'main',
        description: '',
        tickets: [ticketPath],
        copyPackageTickets: [ticketPath],
        contextId: id,
        reuse: true
      })
    )
    expect(item.worktree).toBe(target)
    expect(await readFile(join(target, ticketPath), 'utf8')).toBe(text)
    await writeFile(join(root, ticketPath), 'Geändert')
    expect(await packageTickets(source, root, target, id)).toEqual(new Map())
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}, 60000)
