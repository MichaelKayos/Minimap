/**
 * Die Beispielwerte im Katalog der Vorlagenvariablen (cli-aufrufe/38): was der Start der Umgebung des Fensters
 * mitgäbe, nur lesend: Umgebung, Datum, Branch und Basis. Ist die Umgebung ein angehängter Worktree, stehen Branch
 * und Basis beim Worktree, sonst unter `git`; ohne Repository fehlen beide.
 */
import { parseWorktreeList } from '../../shared/git/worktree-output'
import { sameFolder, type PathPlatform } from '../../shared/path-containment'
import { isoDay } from '../../shared/template-variables/app'
import { environmentContext } from '../../shared/template-variables/environment'
import type { TemplateExample } from '../../shared/template-variables/types'
import type { ExampleReads } from '../ports/git-reads'
import { readBranchAndBase } from './branch-and-base'

/** Ein angehängter Worktree: nicht der erste Eintrag von `git worktree list`. */
async function isLinkedWorktree(cli: ExampleReads, folder: string, platform: PathPlatform): Promise<boolean> {
  const run = await cli.listWorktrees(folder)
  if ('reason' in run || run.exitCode !== 0) return false
  const entries = parseWorktreeList(run.stdout) ?? []
  return entries.findIndex((entry) => sameFolder(entry.path, folder, platform)) > 0
}

export async function readTemplateExample(
  cli: ExampleReads,
  folder: string,
  platform: PathPlatform,
  now = new Date()
): Promise<TemplateExample> {
  const environment = environmentContext(folder)
  const example: TemplateExample = { environment, date: isoDay(now) }
  const git = await readBranchAndBase(cli, folder).catch(() => undefined)
  if (!git) return example
  const linked = await isLinkedWorktree(cli, folder, platform).catch(() => false)
  return linked ? { ...example, worktree: { name: environment.name, ...git } } : { ...example, git }
}
