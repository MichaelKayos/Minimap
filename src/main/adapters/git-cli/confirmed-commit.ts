import { createHash } from 'node:crypto'
import { isSafeRefName } from '../../../shared/git/ref-name'
import type { ConfirmedIndex, GitRun } from '../../ports/git-cli'
import type { HostPlatform } from '../../ports/host-platform'
import { git, ready } from './publish-access'
import { identity, oid, stagedDiff, type GitCall } from './publish-status'

const stale = { reason: 'stale' } as const
const failed = { reason: 'failed' } as const
const denied = { reason: 'denied' } as const

async function confirmedTree(run: GitCall, cwd: string, head: string, matches: (raw: string) => boolean) {
  const tree = (await run(cwd, ['write-tree']))?.trim()
  if (!tree || !oid.test(tree)) return
  const raw = await stagedDiff(run, cwd, head, tree)
  if (!raw || raw.includes('\ufffd') || !matches(raw)) return
  return { tree, raw }
}

/** Erst den unveränderlichen Baum prüfen, dann ausschließlich die bestätigte Referenz fortschreiben.
 * Ein verlorener Ausgang bei update-ref bleibt ungewiss. Ein erneuter Versuch mit altem Elternstand greift nicht. */
export async function confirmedCommit(
  run: GitCall,
  cwd: string,
  { branch, head }: Pick<ConfirmedIndex, 'branch' | 'head'>,
  message: string,
  matches: (raw: string) => boolean,
  allowed: () => boolean | Promise<boolean>,
  policy: GitCall
) {
  const confirmed = await confirmedTree(run, cwd, head, matches)
  if (!confirmed) return stale
  const { tree, raw } = confirmed
  const hash = (await run(cwd, ['commit-tree', tree, '--no-gpg-sign', '-p', head, '-m', message]))?.trim()
  if (!hash || !oid.test(hash)) return failed
  const now = await identity(run, cwd)
  if (now?.branch !== branch || now.head !== head || (await stagedDiff(run, cwd, head)) !== raw) return stale
  // Auch während der Baumprüfung können Hooks, Signaturpflicht oder ein Merge hinzukommen.
  if (!(await ready(policy, cwd, false))) return stale
  if (!(await allowed())) return denied
  const changed = await run(cwd, [
    'update-ref',
    '--no-deref',
    '-m',
    'commit: ' + message.split('\n')[0],
    'refs/heads/' + branch,
    hash,
    head
  ])
  return changed === undefined ? failed : { hash }
}

export async function workflowCommit(
  platform: Pick<HostPlatform, 'runGit'>,
  cwd: string,
  message: string,
  index: ConfirmedIndex,
  allowed: () => Promise<boolean>
): Promise<GitRun> {
  const refused = { reason: 'refused' } as const
  if (!message.trim() || message.includes('\0') || !oid.test(index.head) || !isSafeRefName(index.branch)) return refused
  if (!(await ready(git(platform, true), cwd, false))) return refused
  const matches = (raw: string) => createHash('sha256').update(raw).digest('hex') === index.stamp
  const run = git(platform)
  const result = await confirmedCommit(
    (path, args) => run(path, ['-c', 'protocol.allow=never', ...args]),
    cwd,
    index,
    message,
    matches,
    allowed,
    git(platform, true)
  )
  if ('reason' in result) return result.reason === 'failed' ? failed : refused
  return { stdout: result.hash, stderr: '', exitCode: 0 }
}
