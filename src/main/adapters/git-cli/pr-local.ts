import { realpath } from 'node:fs/promises'
import type { PullRequest, PrInspection } from '../../../shared/pull-requests'
import { isSafeRefName } from '../../../shared/git/ref-name'
import { parseWorktreeList } from '../../../shared/git/worktree-output'
import type { PrWrite, PrReply } from '../../ports/pull-request-git'
import type { PullRequestPlatform } from '../../ports/pull-request-platform'
import { ready } from './publish-access'
import { oid, type GitCall } from './publish-status'

type BranchPair = PullRequest & { branch: string; base: string }

/** `origin` mit der Plattform, die seine Adresse kennt; ohne eine solche `undefined`. */
export async function remote<P extends Pick<PullRequestPlatform, 'repositoryOf'>>(
  run: GitCall,
  env: string,
  platforms: readonly P[]
) {
  const url = (await run(env, ['remote', 'get-url', '--all', 'origin']))?.trim()
  if (!url) return
  for (const platform of platforms) {
    const repository = platform.repositoryOf(url)
    if (repository !== undefined) return { repository, url, platform }
  }
  return
}

export function paired(pr: PullRequest): pr is BranchPair {
  return !!pr.branch && !!pr.base && pr.branch !== pr.base && isSafeRefName(pr.branch) && isSafeRefName(pr.base)
}

/** Seine Commits liegen auf dem Rechner: in einer Arbeitskopie oder an der Spitze eines Branches (ADR 0061). */
export const readable = (pr: PullRequest): pr is BranchPair => (pr.local || pr.commit !== undefined) && paired(pr)

async function resolve(run: GitCall, env: string, branch: string, space = 'refs/heads/') {
  const value = (await run(env, ['rev-parse', '--verify', space + branch + '^{commit}']))?.trim()
  return value && oid.test(value) ? value : undefined
}

/** Kopf und Basis; ein Pull Request aus einem nicht ausgecheckten Branch nennt seinen Kopf selbst (ADR 0061). */
async function ends(run: GitCall, env: string, pr: BranchPair) {
  const own = resolve(run, env, pr.base)
  if (pr.local || !pr.commit) return Promise.all([resolve(run, env, pr.branch), own])
  return [pr.commit, (await resolve(run, env, pr.base, 'refs/remotes/origin/')) ?? (await own)]
}

// Die Arbeitskopien stammen ausschließlich aus der bestätigten Git-Familie, nie aus dem Record.
async function tree(run: GitCall, env: string, branch: string) {
  const list = await run(env, ['worktree', 'list', '--porcelain'])
  const rows = list && parseWorktreeList(list)
  if (!rows) return
  const hit = rows.filter((t) => t.branch === branch)
  if (hit.length === 0) return null
  if (hit.length !== 1) return
  const first = hit[0]!
  if (first.prunable) return
  const path = await realpath(first.path)
  const common = async (cwd: string) => {
    const folder = (await run(cwd, ['rev-parse', '--path-format=absolute', '--git-common-dir']))?.trim()
    return folder && realpath(folder)
  }
  const expected = await common(env)
  if (!expected || (await common(path)) !== expected) return
  if ((await run(path, ['symbolic-ref', 'HEAD']))?.trim() !== 'refs/heads/' + branch) return
  return path
}

async function clean(run: GitCall, path: string) {
  return (
    (await run(path, ['status', '--porcelain=v1', '--untracked-files=normal', '--ignore-submodules=none', '-z'])) === ''
  )
}

// Gleiche Spitzen können ein neuer Draft sein. Nur eine echte Vorfahrenbeziehung
// liefert einen Hinweis auf externe Integration. Bei Squash bleibt die Entscheidung offen.
async function integratedHead(run: GitCall, env: string, head: string, base: string) {
  return head !== base && (await run(env, ['merge-base', '--is-ancestor', head, base])) === ''
}

// Feste Vorsätze: Eigene Einstellungen des Nutzers (`diff.noprefix`) ändern sonst die Pfade im Diff.
const DIFF = ['--no-ext-diff', '--no-textconv', '--no-color', '--src-prefix=a/', '--dst-prefix=b/']

/** Diff und Commits zwischen zwei lokal vorhandenen Commits; `undefined`, wenn einer fehlt. */
export async function changesBetween(run: GitCall, env: string, head: string, base: string) {
  if (!oid.test(head) || !oid.test(base)) return
  const [diff, log] = await Promise.all([
    run(env, ['diff', ...DIFF, base + '...' + head, '--']),
    run(env, ['log', '--no-show-signature', '--format=%h %s', '-100', base + '..' + head, '--'])
  ])
  if (diff === undefined || log === undefined) return
  return { diff, commits: log.split(/\r?\n/).filter(Boolean) }
}

export async function compare(
  run: GitCall,
  env: string,
  pr: BranchPair,
  platforms: readonly PullRequestPlatform[]
): Promise<PrReply<PrInspection>> {
  const [[head, base], folder, origin] = await Promise.all([
    ends(run, env, pr),
    tree(run, env, pr.branch),
    remote(run, env, platforms)
  ])
  if (!head || !base) return { reason: 'missing' }
  if (folder === undefined) return { reason: 'busy' }
  const [integrated, changes, dirty] = await Promise.all([
    integratedHead(run, env, head, base),
    changesBetween(run, env, head, base),
    folder === null ? false : clean(run, folder).then((ok) => !ok)
  ])
  if (!changes) return { reason: 'unavailable' }
  return {
    value: {
      head,
      base,
      ...changes,
      dirty,
      integrated,
      checks: [],
      comments: [],
      ...(origin ? { repository: origin.repository } : {})
    }
  }
}

/** Der letzte bekannte Stand eines PRs, soweit seine Commits lokal liegen; das Ziel ist der zuletzt geholte Stand. */
export async function compareKnown(run: GitCall, env: string, pr: PullRequest): Promise<PrReply<PrInspection>> {
  const head = pr.platform?.head
  if (!head || !pr.base || !isSafeRefName(pr.base)) return { reason: 'no-diff' }
  const base = (await resolve(run, env, pr.base, 'refs/remotes/origin/')) ?? (await resolve(run, env, pr.base))
  // Enthält das Ziel den PR schon, wäre der Vergleich leer, obwohl der PR etwas geändert hat.
  if (!base || (await integratedHead(run, env, head, base))) return { reason: 'no-diff' }
  const changes = await changesBetween(run, env, head, base)
  if (!changes) return { reason: 'no-diff' }
  return { value: { head, base, ...changes, dirty: false, checks: [], comments: [] } }
}

// Ein Konflikt lässt weder Index noch Arbeitsverzeichnis in einem halben Merge zurück.
async function integration(run: GitCall, env: string, pr: BranchPair, action: PrWrite) {
  const { head, base } = action
  const result = (await run(env, ['merge-tree', '--write-tree', base, head]))?.trim()
  if (!result || !oid.test(result)) return
  const parents = action.strategy === 'merge' ? ['-p', base, '-p', head] : ['-p', base]
  const hash = (await run(env, ['commit-tree', result, ...parents, '-m', pr.title]))?.trim()
  return hash && oid.test(hash) ? hash : undefined
}

async function mergeAllowed(policy: GitCall, path: string) {
  if (!(await ready(policy, path, false))) return false
  const config = await policy(path, ['config', '--null', '--name-only', '--list', '--includes'])
  return (
    config !== undefined &&
    !config.split('\0').some((k) => /^(merge\..*\.driver|filter\.|core\.hookspath|submodule\.recurse)/i.test(k))
  )
}

export async function localMerge(
  run: GitCall,
  policy: GitCall,
  env: string,
  pr: BranchPair,
  action: PrWrite
): Promise<PrReply<PullRequest>> {
  const target = await tree(run, env, pr.base)
  if (target === undefined) return { reason: 'busy' }
  if (!(await mergeAllowed(policy, target ?? env))) return { reason: 'unsupported' }
  if (target && !(await clean(run, target))) return { reason: 'dirty' }
  const hash = await integration(run, target ?? env, pr, action)
  if (!hash) return { reason: 'conflict' }
  return integrateCommit(run, env, pr, action, target, hash)
}
async function integrateCommit(
  run: GitCall,
  env: string,
  pr: BranchPair,
  action: PrWrite,
  target: string | null,
  hash: string
): Promise<PrReply<PullRequest>> {
  const [head, base, checkedOut] = await Promise.all([
    resolve(run, env, pr.branch),
    resolve(run, env, pr.base),
    tree(run, env, pr.base)
  ])
  if (head !== action.head || base !== action.base || target !== checkedOut) return { reason: 'stale' }
  if (target && !(await clean(run, target))) return { reason: 'dirty' }
  // Auf ausgecheckten Zielen aktualisiert Git auch Index und Dateien. Sonst schützt die erwartete alte Spitze.
  const args = target
    ? ['merge', '--ff-only', '--no-edit', '--no-autostash', hash]
    : ['update-ref', 'refs/heads/' + pr.base, hash, base]
  await run(target ?? env, args)
  if ((await resolve(run, env, pr.base)) !== hash) return { reason: 'conflict' }
  return { value: { ...pr, merged: true, closed: true } }
}
