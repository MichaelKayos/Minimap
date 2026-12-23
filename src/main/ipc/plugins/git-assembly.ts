import { bindGit } from './git'
import { createGit, createStartupChecks } from './git/service'
import type { GitAdapters } from '../../ports/git-adapters'

/** Beim App-Start bindet Git seine privaten Adapter in den festen Haupt-Teil.
 * Die Liste erhält den fertigen Teil, kein anderes Plugin erhält dessen Eingaben. */
export function assembleGit(parts: Parameters<typeof createGit>[0]) {
  const { git, automation, internals, dispose } = createGit(parts)
  return { git, automation, dispose, main: bindGit(internals), headless: { show: internals.worktrees.show } }
}
export type GitAutomation = ReturnType<typeof assembleGit>['automation']
export type HeadlessGit = ReturnType<typeof assembleGit>['headless']

/** Vor der ersten Beobachtung braucht der Autopilot nur diese beiden Prüfungen. */
export function gitStartChecks(parts: Pick<GitAdapters, 'gitCli'>, root: string) {
  return createStartupChecks(parts, root)
}
