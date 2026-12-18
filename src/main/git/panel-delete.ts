import { branchManager } from '../../shared/git/branch-manager'
import { publicationFailure } from '../../shared/git/panel-policy'
import { createHash } from 'node:crypto'
import { remoteBranchesOf, type BranchesInfo } from '../../shared/git/branches'
import type { GitAction, GitActionOutcome } from '../../shared/git/git-actions'
import { isSafeRefName } from '../../shared/git/ref-name'
import { messages } from '../../shared/i18n/current'
import type { GitCli } from '../ports/git-cli'
import type { GitFiles } from '../ports/git-files'
import type { Resources } from './action-resources'
import { commitLocation } from './commit-review'
import { output, failure, type PanelRun } from './panel-run'

type Reader = { cli: Pick<GitCli, 'pushUrls'>; files: GitFiles }
type Delete = Extract<GitAction, { kind: 'delete-remote-branch' }>

async function address({ files, cli }: Reader, target: Resources) {
  if (!files.bareHead) return
  const urls = await Promise.all(
    [true, false].map(async (write) => output(await cli.pushUrls(target.root, 'origin', write))?.replace(/\r?\n$/, ''))
  )
  const [url, fetch] = urls
  if (!url || url !== fetch || /[\r\n\0]/.test(url)) return
  return url
}
async function destination(reader: Reader, target: Resources, lock: boolean, url?: string) {
  const endpoint = url ?? (await address(reader, target))
  if (!endpoint) return
  const head = await reader.files.bareHead?.(endpoint, lock)
  if (!head) return
  const stamp = [commitLocation(target), endpoint, head.id, head.branch]
  return {
    ...head,
    proof: (name: string, tip: string) =>
      createHash('sha256')
        .update(JSON.stringify([...stamp, name, tip]))
        .digest('hex')
  }
}

export async function qualifyRemote(reader: Reader, target: Resources, info: BranchesInfo) {
  const url = await address(reader, target)
  if (!url) return
  const manager = branchManager(url)
  if (manager) {
    info.manager = manager
    return
  }
  const to = await destination(reader, target, false, url)
  if (!to) return
  info.defaultRemote = to.branch
  for (const row of info.remote) {
    if (row.tip && row.name !== to.branch && isSafeRefName(row.name)) row.proof = to.proof(row.name, row.tip)
  }
}

async function valid(run: PanelRun, action: Delete) {
  const { branch, tip } = action
  const refs = remoteBranchesOf(await run.cli.remoteBranches(run.target.root))
  if (!tip || !refs?.remote.some((row) => row.name === branch && row.tip === tip)) return false
  const to = await destination(run, run.target, false)
  return !!to && to.branch !== branch && to.proof(branch, tip) === action.proof && run.current()
}

export async function deleteRemote(run: PanelRun, action: Delete): Promise<GitActionOutcome> {
  const { branch, tip } = action
  if (action.remote !== 'origin' || !tip || !isSafeRefName(branch) || !(await valid(run, action)))
    return failure('refused')
  const words = messages().gitBranches.remote
  if (!(await run.confirm({ title: words.deleteTitle(branch), body: words.deleteBody(tip), action: words.delete })))
    return failure('cancelled')
  if (!run.current() || !(await run.validate()) || !(await valid(run, action))) return failure('refused')
  const to = await destination(run, run.target, true)
  if (!to) return failure('remote-unsupported')
  if (to.branch === branch || to.proof(branch, tip) !== action.proof) {
    return failure((await to.release()) ? 'refused' : 'remote-recovery')
  }
  return executeDeletion(run, action, tip, to)
}
async function executeDeletion(
  run: PanelRun,
  action: Delete,
  tip: string,
  guard: NonNullable<Awaited<ReturnType<typeof destination>>>
): Promise<GitActionOutcome> {
  const ref = 'refs/heads/' + action.branch
  const result = await run
    .launch(
      [
        'push',
        '--porcelain',
        '--no-follow-tags',
        '--recurse-submodules=no',
        '--force-with-lease=' + ref + ':' + tip,
        'origin',
        ':' + ref
      ],
      async () => (await valid(run, action)) && (await guard.held())
    )
    .catch(() => ({ reason: 'lost' as const }))
  const lost = 'reason' in result && publicationFailure(result.reason) === 'uncertain'
  if (lost) run.uncertain()
  const released = await guard.release(lost)
  if (!released || lost)
    return failure(!('reason' in result) && !result.exitCode ? 'deleted-locked' : 'remote-recovery')
  if ('reason' in result) return failure(publicationFailure(result.reason))
  return result.exitCode === 0 ? { ok: true } : failure('rejected')
}
