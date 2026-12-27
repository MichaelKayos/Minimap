/**
 * Wo Git in einem Ordner seine Hooks sucht (agent-inbox/61). Zeigt `core.hooksPath` in den Ordner, führt Git dort später
 * aus, was ein Agenten-Turn hineinschreibt; darum nennt Minimap diese Ordner seinen Schreibwerkzeugen und Claude.
 */
import { resolve } from 'node:path'
import { absolutePath, type AbsolutePath } from '../../../shared/brands'
import { entryInside } from '../../../shared/path-containment'
import type { HostPlatform } from '../../ports/host-platform'
import type { HooksFolders } from '../../ports/local-tools'
import { realFolder } from '../node-files/real-folder'
import { pathPlatform } from '../platform'

const LIMIT_MS = 5000

export function hooksFoldersOn({ runGit }: Pick<HostPlatform, 'runGit'>): HooksFolders {
  async function line(folder: AbsolutePath, args: readonly string[]): Promise<string | undefined> {
    const run = await runGit(args, { cwd: folder, timeoutMs: LIMIT_MS })
    const text = 'stdout' in run ? run.stdout.replace(/\r?\n$/, '') : ''
    return text === '' ? undefined : text
  }
  return async (folder) => {
    const named = await line(folder, ['config', '--type=path', '--get', 'core.hooksPath'])
    // Ein relativer Pfad zählt ab der Wurzel des Checkouts, nicht ab einem Unterordner.
    const top = named === undefined ? undefined : await line(folder, ['rev-parse', '--show-toplevel'])
    if (named === undefined || top === undefined) return []
    const full = resolve(top, named)
    const real = await realFolder(folder)
    const places = [full, await realFolder(absolutePath(full))]
    const entries = places.flatMap((place) => [folder, real].map((base) => entryInside(base, place, pathPlatform)))
    return [...new Set(entries.flatMap((entry) => entry || []))]
  }
}
