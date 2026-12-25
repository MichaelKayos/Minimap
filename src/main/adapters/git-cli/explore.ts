import * as v from 'valibot'
import { historyScope, inspection, type HistoryScope, type Inspection } from '../../../shared/git/explore'
import { HISTORY_FORMAT, MAX_HISTORY_COMMITS } from '../../../shared/git/history'
import type { GitRun } from '../../ports/git-cli'

type Run = (repo: string, args: readonly string[]) => Promise<GitRun>
const read = [
  '--no-lazy-fetch',
  '--no-optional-locks',
  '--no-replace-objects',
  '--literal-pathspecs',
  '-c',
  'core.fsmonitor=false',
  '-c',
  'protocol.allow=never',
  '-c',
  'log.showSignature=false',
  '-c',
  'log.showNotes=false'
]
const diff = ['--no-ext-diff', '--no-textconv', '--no-color']
function filters(s: HistoryScope) {
  const args = ['--fixed-strings', '--regexp-ignore-case']
  if (s.skip) args.push('--skip=' + s.skip)
  if (s.author) args.push('--author=' + s.author)
  if (s.subject) args.push('--grep=' + s.subject)
  if (s.since) args.push('--since-as-filter=' + s.since + 'T00:00:00')
  if (s.until) args.push('--until=' + s.until + 'T23:59:59')
  if (s.firstParent) args.push('--first-parent')
  if (s.path && s.ref !== 'all' && !s.firstParent) args.push('--follow')
  return args
}
export function scopedHistory(run: Run, repo: string, count: number, scope: HistoryScope): Promise<GitRun> {
  if (!v.is(historyScope, scope) || !Number.isSafeInteger(count)) return Promise.resolve({ reason: 'refused' })
  const refs = scope.ref === 'all' ? ['--all'] : [scope.ref]
  return run(repo, [
    ...read,
    'log',
    ...diff,
    '--no-show-signature',
    '--topo-order',
    '-z',
    '--format=' + HISTORY_FORMAT,
    '--max-count=' + Math.max(1, Math.min(MAX_HISTORY_COMMITS + 1, count)),
    ...filters(scope),
    ...refs,
    '--',
    ...(scope.path ? [scope.path] : [])
  ])
}
function inspectArgs(q: Exclude<Inspection, { kind: 'working' | 'ignored' | 'published' }>): string[] {
  switch (q.kind) {
    case 'reflog':
      return [
        'reflog',
        'show',
        '-n',
        '100',
        '--no-color',
        '--date=iso-strict',
        '--format=%H%x09%gD%x09%gs',
        'HEAD',
        '--'
      ]
    case 'tagObject':
      return ['rev-parse', '--verify', '--end-of-options', 'refs/tags/' + q.name]
    case 'address':
      return ['remote', 'get-url', '--all', q.remote]
    case 'refs':
      return ['for-each-ref', '--sort=refname', '--format=%(refname)', 'refs/heads', 'refs/remotes', 'refs/tags']
    case 'tree':
      return ['ls-tree', '-rz', '--name-only', q.hash, '--']
    case 'file':
      return ['cat-file', 'blob', q.hash + ':' + q.path]
    case 'index':
      return ['cat-file', 'blob', ':' + (q.stage ?? 0) + ':' + q.path]
    case 'blame':
      return ['blame', '--no-textconv', '--date=short', q.hash, '--', q.path]
    case 'unmerged':
      return ['ls-files', '--unmerged', '--', q.path]
    case 'mergeBase':
      return ['merge-base', q.base, q.tip]
  }
}
export function inspectRepository(run: Run, repo: string, query: Inspection): Promise<GitRun> {
  if (!v.is(inspection, query) || query.kind === 'working' || query.kind === 'ignored' || query.kind === 'published')
    return Promise.resolve({ reason: 'refused' })
  return run(repo, [...read, ...inspectArgs(query)])
}
