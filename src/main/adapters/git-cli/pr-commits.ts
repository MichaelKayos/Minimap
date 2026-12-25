/**
 * „Commits holen“ (azure-devops/06, Entscheidung 32): Git holt Quelle und Ziel eines PRs von `origin`, damit der Diff
 * lokal entsteht. Kein Branch, kein Remote-Branch und kein `FETCH_HEAD` ändert sich.
 */
import { isSafeRefName } from '../../../shared/git/ref-name'
import type { PullRequest } from '../../../shared/pull-requests'
import type { PrReply } from '../../ports/pull-request-git'
import { oid, type GitCall } from './publish-status'

/** Nur HTTPS und SSH, ohne Rückfrage nach Zugangsdaten. */
export const NETWORK = [
  'credential.interactive=false',
  'protocol.allow=never',
  'protocol.https.allow=always',
  'protocol.ssh.allow=always'
].flatMap((setting) => ['-c', setting])

const FETCH = ['fetch', '--no-tags', '--no-write-fetch-head', '--no-auto-maintenance', '--recurse-submodules=no', '--']

export async function fetchCommits(run: GitCall, env: string, url: string, pr: PullRequest): Promise<PrReply<true>> {
  const { branch, base, platform } = pr
  if (!platform || !oid.test(platform.head)) return { reason: 'invalid' }
  if (!branch || !base || !isSafeRefName(branch) || !isSafeRefName(base)) return { reason: 'invalid' }
  const present = async () => (await run(env, ['cat-file', '-e', platform.head + '^{commit}'])) !== undefined
  const target = 'refs/heads/' + base
  // Nach dem Abschluss fehlt der Quell-Branch oft; der Merge-Commit des PRs enthält ihn weiter.
  for (const source of ['refs/heads/' + branch, 'refs/pull/' + platform.number + '/merge']) {
    const fetched = await run(env, [...NETWORK, ...FETCH, url, source, target])
    if (fetched !== undefined && (await present())) return { value: true }
  }
  return { reason: 'no-diff' }
}
