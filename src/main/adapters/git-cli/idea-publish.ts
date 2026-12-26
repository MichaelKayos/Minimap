/**
 * Der Weg einer Idee auf GitHub (remote-control/22). Committet werden nur Plan und Tickets, auch wenn das Projekt
 * `.scratch/` ignoriert; ändert der Branch noch anderes, geht nichts hinaus. Hooks und Signaturen führt Minimap nicht
 * aus: Verlangt ein Projekt sie, bleibt es beim Terminal (`publish-access.ts`).
 */
import type { AbsolutePath } from '../../../shared/brands'
import type { GitHubClient } from '../../ports/github-client'
import type { HostPlatform } from '../../ports/host-platform'
import type { BranchPull, IdeaOrder, IdeaPublish, IdeaPulls, PublishReply } from '../../ports/idea-publish'
import { withSection } from '../../../shared/remote/pull-body'
import { remote } from './pr-local'
import { git, pushCommit, ready } from './publish-access'
import { identity, type GitCall } from './publish-status'

const names = (output: string | undefined): string[] => (output ?? '').split('\0').filter(Boolean)

/** Committet, was sich an Plan und Tickets geändert hat, und nichts, was jemand daneben vormerkte. */
async function commitDraft(run: GitCall, cwd: string, { area, message }: IdeaOrder): Promise<boolean> {
  const folder = `.scratch/${area}/`
  const inDraft = (path: string) => /^(?:spec\.md|issues\/[^/]+\.md)$/.test(path.slice(folder.length))
  const listed = names(await run(cwd, ['ls-files', '-z', '--cached', '--others', '--', folder])).filter(inDraft)
  if (listed.length && (await run(cwd, ['add', '--force', '--all', '--', ...new Set(listed)])) === undefined)
    return false
  const staged = await run(cwd, ['diff', '--cached', '--name-only', '--no-renames', '-z', 'HEAD', '--', folder])
  if (staged === undefined) return false
  const changed = names(staged).filter(inDraft)
  if (!changed.length) return true
  const flags = ['--only', '--no-verify', '--no-gpg-sign', '--quiet']
  return (await run(cwd, ['commit', ...flags, '-m', message, '--', ...changed])) !== undefined
}

/** Was die eigenen Commits des Branches ändern: nichts, nur den Entwurf oder mehr. */
async function changes(run: GitCall, cwd: string, base: string, area: string) {
  const from = `refs/remotes/origin/${base}`
  // Ein ungewöhnlicher Name steht in Anführungszeichen und gilt damit als fremd.
  const log = await run(cwd, ['log', '-c', '--name-only', '--format=', `${from}..HEAD`, '--'])
  if (log === undefined) return 'branch'
  const paths = log.split('\n').filter(Boolean)
  if (!paths.length) return 'empty'
  return paths.every((path) => path.startsWith(`.scratch/${area}/`)) ? undefined : 'foreign'
}

interface BranchPlace {
  branch: string
  url: string
  /** Der Hauptbranch auf GitHub. */
  base: string
}

interface Parts {
  run: GitCall
  policy: GitCall
  pulls: IdeaPulls
  github: Pick<GitHubClient, 'repositoryOf'>
}

/** Der Stand, auf dem der Auftrag arbeitet, oder warum er nicht beginnt. */
async function check(
  { run, policy, pulls, github }: Parts,
  cwd: string,
  order: IdeaOrder
): Promise<PublishReply<BranchPlace>> {
  const state = await identity(run, cwd)
  if (!state?.branch.startsWith(`minimap/${order.area}/`)) return { reason: 'branch' }
  const origin = await remote(run, cwd, [github])
  const push = (await run(cwd, ['remote', 'get-url', '--push', '--all', 'origin']))?.trim()
  if (!origin || push !== origin.url) return { reason: 'no-remote' }
  if (origin.repository !== order.repository) return { reason: 'changed' }
  if (!(await ready(policy, cwd, false)) || !(await ready(policy, cwd, true))) return { reason: 'policy' }
  const info = await pulls.repository(origin.repository)
  if ('reason' in info) return info
  if (info.value.isPublic !== order.isPublic) return { reason: 'changed' }
  return { value: { branch: state.branch, url: origin.url, base: info.value.base } }
}

/** Bringt den Branch auf GitHub auf den Stand des Worktrees; `value`: ob es dort etwas zu sehen gibt. */
async function bring(
  { run }: Parts,
  cwd: string,
  order: IdeaOrder,
  place: BranchPlace,
  pull: BranchPull | null
): Promise<PublishReply<true>> {
  if (!order.allowed()) return { reason: 'gone' }
  if (!(await commitDraft(run, cwd, order))) return { reason: 'commit' }
  const refusal = await changes(run, cwd, place.base, order.area)
  if (refusal) return { reason: refusal }
  const now = await identity(run, cwd)
  if (now?.branch !== place.branch) return { reason: 'branch' }
  if (pull?.head === now.head) return { value: true }
  if (!order.allowed()) return { reason: 'gone' }
  const pushed = await pushCommit(run, cwd, { url: place.url, head: now.head, branch: place.branch })
  return pushed === undefined ? { reason: 'push' } : { value: true }
}

async function publish(parts: Parts, cwd: string, order: IdeaOrder): Promise<PublishReply<number>> {
  const checked = await check(parts, cwd, order)
  if ('reason' in checked) return checked
  const place = checked.value
  const { repository, title, section } = order
  const { pulls } = parts
  const found = await pulls.find(repository, place.branch)
  if ('reason' in found) return found
  const pull = found.value
  if (!pull && !order.create) return { reason: 'closed' }
  if (pull?.handed) return { reason: 'handed' }
  const brought = await bring(parts, cwd, order, place, pull)
  if ('reason' in brought) return brought
  if (!order.allowed()) return { reason: 'gone' }
  if (!pull) return pulls.create(repository, { base: place.base, branch: place.branch, title, body: section })
  const body = withSection(pull.body, section)
  if (body === undefined || body === pull.body.replaceAll('\r\n', '\n')) return { value: pull.number }
  return (await pulls.describe(repository, pull.number, body)) ? { value: pull.number } : { reason: 'github' }
}

export function ideaPublish(
  platform: Pick<HostPlatform, 'runGit'>,
  github: Pick<GitHubClient, 'ideas' | 'repositoryOf'>
): IdeaPublish | undefined {
  const { ideas } = github
  if (!ideas) return
  const run = git(platform)
  const parts: Parts = { run, policy: git(platform, true), pulls: ideas, github }
  return {
    async place(cwd: AbsolutePath) {
      try {
        const origin = await remote(run, cwd, [github])
        if (!origin) return { reason: 'no-remote' }
        const info = await ideas.repository(origin.repository)
        if ('reason' in info) return info
        return { value: { repository: origin.repository, isPublic: info.value.isPublic } }
      } catch {
        return { reason: 'github' }
      }
    },
    async publish(cwd, order) {
      try {
        return await publish(parts, cwd, order)
      } catch {
        return { reason: 'github' }
      }
    }
  }
}
