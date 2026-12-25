import type { ReadOriginUrl } from '../../ports/azure-devops'
import type { GitCli } from '../../ports/git-cli'

/** Die Adresse von `origin` über Git; kein Repository, kein `origin` und jeder Fehler sind „keine“. */
export function originUrl(git: Pick<GitCli, 'pushUrls'>): ReadOriginUrl {
  return async (root) => {
    const run = await git.pushUrls(root, 'origin', false)
    return 'reason' in run || run.exitCode !== 0 ? undefined : run.stdout.split(/\r?\n/)[0] || undefined
  }
}
