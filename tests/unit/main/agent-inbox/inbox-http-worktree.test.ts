/**
 * Ein Worktree über HTTP (mcp-server/05, Spec Q18, Entscheidung 2026-12-18 „Umgebung, Unterordner, Worktrees“,
 * ADR 0020 „Ein Stamm, ein Schreiber“): Offen ist der Haupt-Checkout; der Agent arbeitet im Geschwister-Worktree und
 * nennt dessen Ordner (oder einen darin) in `X-Minimap-Folder`. Der Endpunkt lässt ihn zu, weil er zum selben
 * Repository gehört, und verbindet mit dem Worktree; der Koordinator der App ordnet ihn über den bestätigten Stamm der
 * Inbox zu, wie über stdio. Ohne bestätigten Stamm lehnen beide Wege ab, und nichts wird geschrieben. Ein fremder
 * Ordner bleibt `folder-not-open`.
 */
import { mkdir, mkdtemp, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { newInboxIdentity } from '@src/main/adapters/app-data/inbox-host'
import { nodeGitFiles as gitFiles } from '@src/main/adapters/node-files/git-files'
import type { InboxFile } from '@src/main/ports/inbox-host'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { inboxEndpoint, inboxStack, type InboxStack } from './inbox-http.testutil'

describe('Worktree über HTTP wie über stdio', { timeout: 60000 }, () => {
  let base: string
  let root: AbsolutePath
  let worktree: AbsolutePath
  let file: InboxFile
  let app: InboxStack
  let stdio: InboxStack
  let http: Awaited<ReturnType<typeof inboxEndpoint>>
  const head = 'a'.repeat(40)

  beforeEach(async () => {
    base = await realpath(await mkdtemp(join(tmpdir(), 'inbox-http-worktree-')))
    root = absolutePath(join(base, 'main'))
    worktree = absolutePath(join(base, 'zweig'))
    file = (...names) => absolutePath(join(base, 'Daten', ...names))
    const common = join(root, '.git')
    const admin = join(common, 'worktrees', 'zweig')
    await mkdir(admin, { recursive: true })
    await mkdir(worktree)
    await writeFile(join(common, 'HEAD'), 'ref: refs/heads/main\n')
    await writeFile(join(worktree, '.git'), 'gitdir: ' + admin)
    await writeFile(join(admin, 'commondir'), '../..')
    await writeFile(join(admin, 'gitdir'), join(worktree, '.git'))
    const listWorktrees = async () => ({
      value: [root, worktree].map((path) => `worktree ${path}\nHEAD ${head}\nbranch refs/heads/main\n\n`).join('')
    })
    app = inboxStack(file, true, { gitFiles, listWorktrees })
    stdio = inboxStack(file, false, { gitFiles, listWorktrees })
    http = await inboxEndpoint(app, () => [root])
  })
  afterEach(async () => {
    await http.close()
    await app.coordinator.dispose()
    await stdio.coordinator.dispose()
    await rm(base, { recursive: true, force: true, maxRetries: 3 })
  })

  const register = {
    name: 'Zweig',
    rights: ['read', 'send', 'create'],
    targets: ['human:owner'],
    idempotency_key: 'anmelden'
  }

  it('ohne bestätigten Stamm lehnen HTTP und stdio ab, und nichts wird geschrieben', async () => {
    const web = await http.client(worktree)
    expect(await web.call('register_agent', register)).toEqual({ reason: 'conflict' })
    expect(await web.call('send_message', { ...register, body: 'x', kind: 'message', to: ['human:owner'] })).toEqual({
      reason: 'conflict'
    })
    expect(await stdio.coordinator.connect(worktree, newInboxIdentity())).toEqual({ reason: 'conflict' })
    expect(await readdir(worktree)).toEqual(['.git'])
    expect(await readdir(root)).toEqual(['.git'])
    expect(await readdir(file('inbox-roots')).catch(() => [])).toEqual([])
  })

  it('ein Ordner außerhalb von Umgebung und Worktrees bleibt folder-not-open', async () => {
    await mkdir(join(base, 'fremd'))
    const web = await http.client(absolutePath(join(base, 'fremd')))
    expect(await web.call('register_agent', register)).toEqual({ reason: 'folder-not-open' })
  })

  it('mit bestätigtem Stamm landet der Worktree in der Inbox des Stamms, über HTTP wie über stdio', async () => {
    const stamm = await app.coordinator.resolve(root)
    if ('reason' in stamm) throw new Error(stamm.reason)
    await mkdir(join(worktree, 'src'))
    const web = await http.client(absolutePath(join(worktree, 'src')))
    expect(await web.call('register_agent', register)).toMatchObject({ value: { state: 'pending' } })
    const local = await stdio.connect(worktree)
    try {
      expect(await local.call('register_agent', { ...register, idempotency_key: 'lokal' })).toMatchObject({
        value: { state: 'pending' }
      })
    } finally {
      local.close()
    }
    const list = await app.access.review(root, () => true)
    if ('reason' in list) throw new Error(list.reason)
    expect(list.value.grants.map((grant) => grant.client).sort()).toEqual(['HTTP', 'MCP'])
    const viaWorktree = await app.coordinator.resolve(worktree)
    expect(viaWorktree).toMatchObject({ value: { id: stamm.value.id, root } })
  })
})
