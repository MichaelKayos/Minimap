import type { AbsolutePath } from '../../../shared/brands'
import { readTicket } from '../../../shared/workflow/markdown'
import { relativePath } from '../../../shared/workflow/paths'
import type { WatchedEvent } from '../../../shared/workflows/triggers'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { GitCli } from '../../ports/git-cli'

export interface TriggerSources {
  now: () => number
  read: (event: WatchedEvent) => Promise<string | undefined>
}

export function projectEvents(
  environment: AbsolutePath,
  files: EnvironmentFiles,
  git: Pick<GitCli, 'head'>
): TriggerSources {
  async function readHead() {
    const result = await git.head(environment)
    if ('reason' in result) return undefined
    if (result.exitCode === 1) return 'missing'
    return result.exitCode === 0 ? result.stdout.trim() : undefined
  }

  async function read(event: WatchedEvent) {
    if (event.kind === 'git') return readHead()
    const path = relativePath(event.path)
    if (!path) return undefined
    const info = await files.stat(environment, path)
    if ('reason' in info) return info.reason === 'missing' ? 'missing' : undefined
    if (info.kind !== 'file') return undefined
    if (event.kind === 'feature') return 'exists'
    if (event.kind === 'file') return JSON.stringify([info.identity, info.stamp])
    const result = await files.readText(environment, path)
    if ('reason' in result) return undefined
    const ticket = readTicket(path, result.text, result.version)
    return ticket?.status === 'ready-for-agent' ? 'ready' : 'other'
  }
  return { now: Date.now, read }
}
