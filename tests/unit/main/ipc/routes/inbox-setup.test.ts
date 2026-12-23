import { jsonInbox } from '@src/main/adapters/app-data/inbox-profile'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { inboxAccess } from '@src/shared/contract/inbox-access'
import { routeInboxAccess } from '@src/main/ipc/routes/inbox-access'
import { routeHarness } from '@tests/support/route-harness'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'
import {
  createInboxAccess,
  createInboxClaims,
  createInboxCoordinator,
  createInboxMcp,
  createInboxThreadWriter
} from '@src/main/agent-inbox'
import { createAppFiles } from '@src/main/host'
import { inboxHost } from '@src/main/adapters/app-data/inbox-host'
import { createAppData } from '@src/main/adapters/app-data'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { nodeGitFiles as gitFiles } from '@src/main/adapters/node-files/git-files'

it('prüft das lokale Protokoll am bestätigten Stamm ohne Agent, Schreibfreigabe oder Provider', async () => {
  const root = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'Inbox Test '))))
  const appFiles = createAppFiles({
    userData: join(root, 'userdata'),
    logs: root,
    appPath: join(root, 'resources', 'app.asar'),
    packaged: true,
    version: '1',
    runtime: 'Test'
  })
  const data = jsonInbox(createAppData(appFiles.file))
  const coordinator = createInboxCoordinator({
    host: inboxHost(appFiles.file),
    desktop: true,
    files,
    gitFiles,
    listWorktrees: async () => ({ reason: 'missing' }),
    writer: createInboxThreadWriter(files)
  })
  const access = createInboxAccess(data, coordinator)
  const mcp = createInboxMcp({
    coordinator,
    access,
    claims: createInboxClaims(coordinator),
    files,
    data,
    desktop: true
  })
  const handle = vi.fn(mcp.handle)
  coordinator.onCommand(handle)
  const sender = fakePage(2)
  const environmentOf = vi.fn().mockReturnValue({ path: root, name: 'Test' })
  const route = routeHarness<Page>((router) =>
    routeInboxAccess(router, {
      registry: { environmentOf },
      appFiles,
      gitFiles,
      inboxCoordinator: coordinator,
      inboxAccess: access,
      platform: { id: 'win32' },
      files,
      inboxProfile: data
    })
  )
  try {
    const result = await route.call(inboxAccess.configuration, { verify: true }, sender)
    expect(result).toMatchObject({ value: { version: 2, environment: root, verified: false, installed: false } })
    if (!('value' in result)) return
    expect(JSON.parse(result.value.configuration)).toEqual({
      mcpServers: {
        'minimap-inbox': {
          command: join(root, 'resources', 'bin', 'minimap-inbox.exe'),
          args: ['inbox', '--environment', root]
        }
      }
    })
    expect(handle).toHaveBeenCalledTimes(1)
    expect(handle.mock.calls[0]?.[1]).toEqual({ name: 'get_inbox_info', arguments: { versions: [2] } })
    expect(await access.review(root, () => true)).toMatchObject({ value: { grants: [] } })
    expect(await route.call(inboxAccess.setup, { action: 'preview' }, sender)).toHaveProperty('state', 'preview')
  } finally {
    await coordinator.dispose()
    await rm(root, { recursive: true, force: true })
  }
}, 30000)
