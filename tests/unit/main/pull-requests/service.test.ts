import { mkdtemp, rm, readFile, realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createPullRequests } from '@src/main/pull-requests'
import { expect, it } from 'vitest'
import { exec, ok, repo } from './repo'

it('legt im echten Git-Projekt je Branch nur einen Draft an und merkt Rang und persönliche Notizen getrennt', async () => {
  const folder = await realpath(await mkdtemp(join(tmpdir(), 'minimap-pr-')))
  try {
    const { root, parts, contextId } = await repo(folder)
    const service = createPullRequests(parts)
    const input = { title: 'CSV', description: 'Umlaute', branch: 'feature/csv', base: 'main', tickets: [], contextId }
    const noDisk = createPullRequests({
      ...parts,
      files: { ...parts.files, writeText: async () => ({ reason: 'no-space' }) }
    })
    expect(await noDisk.create(root, input)).toEqual({ reason: 'unavailable' })
    const first = ok(await service.create(root, input))
    expect(first.worktree).toBeTruthy()
    expect(first.platform).toBeNull()
    expect(ok(await service.create(root, input)).id).toBe(first.id)
    const other = ok(await service.create(root, { ...input, branch: 'feature/preview' }))
    const before = ok(await service.list(root))
    expect(before.items.map((p) => p.id)).toEqual([first.id, other.id])
    const ranked = ok(await service.change(root, before.revision, { kind: 'rank', ids: [other.id, first.id] }))
    expect(ranked.items.map((p) => p.id)).toEqual([other.id, first.id])
    expect(await service.change(root, before.revision, { kind: 'favorite', id: first.id })).toEqual({ reason: 'stale' })
    const noted = ok(
      await service.change(root, ranked.revision, { kind: 'note', id: first.id, head: 'abc', text: 'Lokal' })
    )
    expect(noted.items[1]?.notes[0]?.text).toBe('Lokal')
    const one = ok(await service.change(root, noted.revision, { kind: 'favorite', id: other.id }))
    const both = ok(await service.change(root, one.revision, { kind: 'favorite', id: first.id }))
    const favorites = ok(
      await service.change(root, both.revision, { kind: 'favorite-order', ids: [first.id, other.id] })
    )
    expect(favorites.favoriteOrder).toEqual([first.id, other.id])
    expect(favorites.items.map((p) => p.id)).toEqual([other.id, first.id])
    const text = await readFile(join(first.worktree!, '.minimap', 'pull-requests', first.id + '.md'), 'utf8')
    expect(text).not.toContain('Lokal')
    expect(text).not.toContain(first.worktree)
    const reopened = ok(await createPullRequests(parts).list(root))
    expect(reopened.items.map((p) => p.id)).toEqual([other.id, first.id])
    expect(ok(await service.inspect(root, first.id)).dirty).toBe(true)
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}, 60000)

it('verwendet nur ausdrücklich zugeordnete freie Arbeitskopien für eine vorhandene Quelle', async () => {
  const folder = await realpath(await mkdtemp(join(tmpdir(), 'minimap-reuse-')))
  try {
    const { root, parts, contextId } = await repo(folder)
    const service = createPullRequests(parts)
    const input = {
      title: 'Export',
      branch: 'feature/export',
      base: 'main',
      tickets: [],
      description: 'Export',
      contextId,
      reuse: true
    }
    expect(await service.create(root, input)).toEqual({ reason: 'missing' })
    await exec('git', ['checkout', '-b', input.branch], { cwd: root, windowsHide: true })
    expect(await service.create(root, input)).toEqual({ reason: 'forbidden' })
    expect(await parts.workContexts.assign(root, contextId, root)).toMatchObject({ value: true })
    const list = parts.git.nativeFolders.list
    parts.git.nativeFolders.list = async () => ({ value: [{ path: root, key: 'key', busy: true }] })
    expect(await service.create(root, input)).toEqual({ reason: 'busy' })
    parts.git.nativeFolders.list = list
    expect(ok(await service.create(root, input)).worktree).toBe(root)
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}, 60000)
