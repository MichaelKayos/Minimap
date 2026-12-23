import { realpath } from 'node:fs/promises'
import type { PullRequest, PrInspection } from '../../../shared/pull-requests'
import { isSafeRefName } from '../../../shared/git/ref-name'
import { parseWorktreeList } from '../../../shared/git/worktree-output'
import type { PrWrite, PrReply } from '../../ports/pull-request-git'
import { ready } from './publish-access'
import { oid, type GitCall } from './publish-status'

type BranchPair = PullRequest & { branch: string; base: string }

export async function remote(run: GitCall, env: string) {
  const url = (await run(env, ['remote', 'get-url', '--all', 'origin']))?.trim()
  if (!url) return
  const path = url
    .replace(/^(https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)/i, '')
    .replace(/\.git$/, '')
  if (!/^(https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)/i.test(url)) return
  if (!/^[a-z0-9][a-z0-9-]*\/[a-z0-9_-][a-z0-9_.-]*$/i.test(path)) return
  return { repository: path, url }
}

export function paired(pr: PullRequest): pr is BranchPair {
  return !!pr.branch && !!pr.base && pr.branch !== pr.base && isSafeRefName(pr.branch) && isSafeRefName(pr.base)
}

async function resolve(run: GitCall, env: string, branch: string) {
  const value = (await run(env, ['rev-parse', '--verify', 'refs/heads/' + branch + '^{commit}']))?.trim()
  return value && oid.test(value) ? value : undefined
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

export async function compare(run: GitCall, env: string, pr: BranchPair): Promise<PrReply<PrInspection>> {
  const [head, base, folder, origin] = await Promise.all([
    resolve(run, env, pr.branch),
    resolve(run, env, pr.base),
    tree(run, env, pr.branch),
    remote(run, env)
  ])
  if (!head || !base) return { reason: 'missing' }
  if (folder === undefined) return { reason: 'busy' }
  const [integrated, diff, log, dirty] = await Promise.all([
    integratedHead(run, env, head, base),
    run(env, ['diff', '--no-ext-diff', '--no-textconv', '--no-color', base + '...' + head, '--']),
    run(env, ['log', '--no-show-signature', '--format=%h %s', '-100', base + '..' + head, '--']),
    folder === null ? false : clean(run, folder).then((ok) => !ok)
  ])
  if (diff === undefined || log === undefined) return { reason: 'unavailable' }
  return {
    value: {
      head,
      base,
      diff,
      dirty,
      integrated,
      commits: log.split(/\r?\n/).filter(Boolean),
      checks: [],
      comments: [],
      ...(origin ? { repository: origin.repository } : {})
    }
  }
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
