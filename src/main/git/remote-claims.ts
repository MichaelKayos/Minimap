import { remoteBranchesOf } from '../../shared/git/branches'
import { commitCountOf } from '../../shared/git/worktree-output'
import { ownerOfBranch } from '../../shared/git/worktrees'
import type { RemoteClaim } from '../../shared/autopilot/queue'
import type { GitCli } from '../ports/git-cli'
import { matchesSquash } from './worktree-list'

type PullLinks = (url: string, base: string) => Promise<Map<string, string>>

/** Nach dem Holen nur den Stand des Upstreams lesen. Bei unklarer Zusammenführung bleibt der Anspruch. */
export async function remoteClaims(git: GitCli, root: string, remote: string, base: string, links?: PullLinks) {
  const branches = remoteBranchesOf(await git.remoteBranches(root, remote), remote)
  if (!branches) return undefined
  const claims: RemoteClaim[] = []
  for (const { name, tip, time } of branches.remote) {
    const owner = ownerOfBranch(name)
    if (owner?.kind !== 'ticket' || !tip) continue
    if (await mergedIntoHead(git, root, tip)) continue
    claims.push({ feature: owner.feature, number: owner.number, branch: name, time })
  }
  if (links && claims.length) await linkClaims(git, root, remote, base, links, claims)
  return claims
}
async function linkClaims(
  git: GitCli,
  root: string,
  remote: string,
  base: string,
  links: PullLinks,
  claims: RemoteClaim[]
) {
  const urls = await git.pushUrls(root, remote, false)
  if (!('reason' in urls) && urls.exitCode === 0) {
    const pulls = await links(urls.stdout.trim(), base)
    for (const claim of claims) claim.url = pulls.get(claim.branch)
  }
}

/** Maßstab für Remote-Ansprüche und Prüfbremse ist der ausgecheckte Stand, unabhängig von der gemerkten Basis. */
export async function mergedIntoHead(git: GitCli, root: string, tip: string) {
  return (
    commitCountOf(await git.countCommits(root, 'HEAD', tip)) === 0 ||
    (await matchesSquash(root, 'HEAD', tip, git)) === true
  )
}
