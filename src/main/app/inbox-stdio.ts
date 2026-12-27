import { jsonInbox } from '../adapters/app-data/inbox-profile'
import { fileWatcher, realPathOf } from '../adapters/chokidar/file-watcher'
import { managedInboxTools } from '../../shared/agent-provider'
import {
  createInboxAccess,
  createInboxClaims,
  createInboxCoordinator,
  createInboxMcp,
  createInboxThreadWriter,
  inboxMcpTools
} from '../agent-inbox'
import { createAppData } from '../adapters/app-data'
// Direkt, nicht über den Einstieg des Ordners: Das Bündel der stdio-Inbox zieht sonst die Umgebungen mit.
import { createWatchHubs } from '../environment/watch-hub'
import { inboxHost } from '../adapters/app-data/inbox-host'
import { clientIdentity, provisionInboxIdentity } from '../adapters/app-data/inbox-identity'
import { environmentFiles as files } from '../adapters/node-files/text-files'
import { nodeGitFiles as gitFiles } from '../adapters/node-files/git-files'
import { platform } from '../adapters/platform'
import { serveInbox } from '../adapters/inbox-stdio/transport'
import { readLaunch, standaloneGit } from '../adapters/inbox-stdio/launch'
import { standaloneGitInbox } from '../ipc/plugins/git-inbox'

export async function runInboxStdio(): Promise<boolean> {
  const launch = await readLaunch(platform.id)
  if (!launch) return false
  const { file, root, client, turn } = launch
  // Dieselbe Gruppe `inbox` des Ports `Git` wie in der App, über ein eigenes `git` (architecture/134).
  const { listWorktrees, trackedInbox } = standaloneGitInbox(standaloneGit(platform.id))
  const coordinator = createInboxCoordinator({
    host: inboxHost(file),
    desktop: false,
    gitFiles,
    listWorktrees,
    trackedInbox,
    files,
    writer: createInboxThreadWriter(files)
  })
  try {
    const data = jsonInbox(createAppData(file))
    const access = createInboxAccess(data, coordinator)
    const claims = createInboxClaims(coordinator)
    coordinator.onCommand(
      createInboxMcp({
        coordinator,
        access,
        claims,
        files,
        data,
        watcher: createWatchHubs({ watcher: fileWatcher, realpath: realPathOf })
      }).handle
    )
    const resolved = await coordinator.resolve(root)
    if ('reason' in resolved) return false
    const { id } = resolved.value
    if (launch.action === 'provision') {
      if (client !== undefined || turn !== undefined) return false
      const slot = await provisionInboxIdentity(file, id)
      if ('reason' in slot) return false
      process.stdout.write(slot.value.handle + '\n')
      return true
    }
    const identity = await clientIdentity(file, id, client, turn)
    if ('reason' in identity) return false
    const connection = await coordinator.connect(root, identity.value)
    if ('reason' in connection) return false
    try {
      const tools =
        turn === undefined
          ? inboxMcpTools
          : inboxMcpTools.filter((tool) => managedInboxTools.some((name) => name === tool.name))
      await serveInbox(connection.value, tools)
      return true
    } finally {
      connection.value.close()
    }
  } finally {
    await coordinator.dispose()
  }
}
