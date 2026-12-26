/** Die Übergabe eines Pull Requests an den Autopiloten (remote-control/23), mit dem Stand, den die Listen danach zeigen. */
import type { AbsolutePath } from '../../shared/brands'
import { githubOf } from '../../shared/pr-platform'
import type { PullRequest } from '../../shared/pull-requests'
import type { HandoverOrder, HandoverReply, PullRequestGit } from '../ports/pull-request-git'
import type { createLive } from './live'

export async function handOver(
  { remote, live }: { remote: Pick<PullRequestGit, 'handOver'>; live: Pick<ReturnType<typeof createLive>, 'wrote'> },
  root: AbsolutePath,
  project: string,
  pr: PullRequest,
  order: Omit<HandoverOrder, 'number'>
): Promise<HandoverReply> {
  const github = githubOf(pr)
  if (!github || !remote.handOver) return { reason: 'github' }
  const done = await remote.handOver(root, { ...order, number: github.number })
  if ('value' in done) live.wrote(project, done.value, pr)
  return done
}
