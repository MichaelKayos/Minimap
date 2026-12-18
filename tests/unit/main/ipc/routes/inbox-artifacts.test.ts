import { afterEach, beforeEach, it, expect, describe, vi } from 'vitest'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, realpath, mkdir, readFile, rm, writeFile, symlink, stat, truncate, readdir } from 'node:fs/promises'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { inboxArtifacts } from '@src/shared/contract/inbox-artifacts'
import { artifactLimit } from '@src/shared/agent-inbox/artifacts'
import { routeHarness } from '@tests/support/route-harness'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'
import { routeInboxArtifacts } from '@src/main/ipc/routes/inbox-artifacts'
import { createInboxCoordinator, createInboxThreadWriter, type InboxCoordinator } from '@src/main/agent-inbox'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { nodeGitFiles as gitFiles } from '@src/main/adapters/node-files/git-files'
import { inboxHost } from '@src/main/adapters/app-data/inbox-host'

describe('Artefaktkopien am bestätigten Stamm', { timeout: 30000 }, () => {
  let directory: string, root: AbsolutePath, folder: string, threadId: string
  let coordinator: InboxCoordinator
  const sender = fakePage(7)
  const environmentOf = vi.fn()
  const writer = createInboxThreadWriter(files)
  beforeEach(async () => {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'inbox-copy-')))
    root = absolutePath(join(directory, 'projekt'))
    await mkdir(root)
    environmentOf.mockReturnValue({ name: 'Projekt', path: root })
    coordinator = createInboxCoordinator({
      host: inboxHost((...parts) => absolutePath(join(directory, 'daten', ...parts))),
      files,
      writer,
      desktop: true,
      gitFiles,
      listWorktrees: async () => ({ reason: 'missing' })
    })
    const created = await writer.create(root, {
      mode: 'addressed',
      to: ['agent:tester'],
      body: 'Datei prüfen',
      references: [],
      kind: 'message',
      expectsResponse: false
    })
    if ('reason' in created) throw new Error(created.reason)
    threadId = created.id
    folder = join(root, '.minimap', 'chats', threadId)
  }, 30000)
  afterEach(async () => {
    await coordinator.dispose()
    await rm(directory, { recursive: true, force: true })
  })
  function routes() {
    return routeHarness<Page>((router) =>
      routeInboxArtifacts(router, { inboxCoordinator: coordinator, files, registry: { environmentOf } })
    )
  }
  async function copy(source: string) {
    return routes().call(inboxArtifacts.copy, { threadId, source }, sender)
  }
  it('kopiert nur ausdrücklich unter artifacts, verlinkt relativ und zeigt aktiven Inhalt nur als Text', async () => {
    const source = 'beispiel.html'
    const html = '<script>globalThis.test=true</script>'
    await writeFile(join(root, source), html, { mode: 0o755 })
    const saved = await copy(source)
    if ('reason' in saved) throw new Error(saved.reason)
    expect(saved.value.kind).toBe('artifact')
    expect(saved.value.path.startsWith('.minimap/chats/' + threadId + '/artifacts/')).toBe(true)
    expect(saved.value.path).not.toMatch(/\.html$/)
    const destination = join(root, saved.value.path)
    expect((await stat(destination)).mode & 0o111).toBe(0)
    await writeFile(join(root, source), 'Neue Fassung')
    expect(await readFile(destination, 'utf8')).toBe(html)
    expect(await routes().call(inboxArtifacts.preview, { path: saved.value.path }, sender)).toMatchObject({
      value: { text: html }
    })
    expect(
      await writer.send(root, {
        threadId,
        body: 'Siehe Anhang',
        kind: 'message',
        to: ['agent:tester'],
        expectsResponse: false,
        references: [saved.value]
      })
    ).toHaveProperty('ok', true)
    await rm(destination)
    expect(await routes().call(inboxArtifacts.preview, { path: saved.value.path }, sender)).toEqual({
      reason: 'missing'
    })
  })
  it('verweigert Traversal, Symlinks auf jeder Seite, fremde Ordner und zu große Dateien', async () => {
    const outside = join(directory, 'extern')
    await mkdir(outside)
    await writeFile(join(outside, 'datei.md'), 'privat')
    await symlink(outside, join(root, 'link'), 'junction')
    expect(await copy('link/datei.md')).toEqual({ reason: 'outside' })
    expect(await copy('../extern/datei.md')).toEqual({ reason: 'outside' })
    expect(await routes().call(inboxArtifacts.preview, { path: 'datei.md' }, sender)).toEqual({ reason: 'outside' })
    await writeFile(join(root, 'gross.bin'), '')
    await truncate(join(root, 'gross.bin'), artifactLimit + 1)
    expect(await copy('gross.bin')).toEqual({ reason: 'too-large' })
    await symlink(outside, join(folder, 'artifacts'), 'junction')
    await writeFile(join(root, 'notiz.txt'), 'Inhalt')
    expect(await copy('notiz.txt')).toEqual({ reason: 'outside' })
    expect(await readdir(outside)).toEqual(['datei.md'])
  })
  it('verweigert die Kopie nach einem Fensterwechsel oder einer Archivierung', async () => {
    await writeFile(join(root, 'hinweis.txt'), 'Test')
    environmentOf.mockReturnValueOnce({ path: root }).mockReturnValueOnce(null)
    expect(await copy('hinweis.txt')).toHaveProperty('reason')
    await writer.change(root, { threadId, change: { kind: 'archive' } })
    expect(await copy('hinweis.txt')).toEqual({ reason: 'archived' })
    expect(await readdir(folder)).not.toContain('artifacts')
  })
})
