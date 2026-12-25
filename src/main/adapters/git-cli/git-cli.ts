/**
 * Adapter zum Port `ports/git-cli.ts`: die benannten Befehle (ADR 0016, 0017;
 * die der Git-Leiste nach ADR 0022 in `git-bar-commands.ts`),
 * gestartet über die Plattform, die weiß, wo `git` liegt und wie es startet.
 */
import { is } from 'valibot'
import { stagedArgs, rootDelta } from './publish-status'
import { workflowCommit } from './confirmed-commit'
import { markdownPath } from '../../../shared/markdown-draft'
import { reviewPath } from '../../../shared/git/review-diff'
import { isSafeRefName } from '../../../shared/git/ref-name'
import { MAX_DETAIL_COMMITS } from '../../../shared/git/worktree-details'
import type { GitCli, GitRun } from '../../ports/git-cli'
import type { HostPlatform } from '../../ports/host-platform'
import { gitWriteOn } from './git-write'
import { gitBarCommands } from './git-bar-commands'

/** Länger wartet niemand auf eine Zeile in der Statusleiste. */
const GIT_TIMEOUT_MS = 10_000

/**
 * Anlegen und Entfernen schreiben einen ganzen Checkout, bei großen Repos und
 * Virenscannern unter Windows auch Minuten lang. Ein Abbruch mitten darin ließe
 * einen halben, gesperrten Worktree zurück; darum großzügig.
 */
const WORKTREE_WRITE_TIMEOUT_MS = 300_000

/** Nur lesen, nichts sperren (ADR 0017). */
const STATUS_ARGS = [
  '--no-optional-locks',
  '--no-replace-objects',
  'status',
  '--porcelain=v2',
  '--branch',
  '-z'
] as const

/**
 * Einstellungen nur für diesen Aufruf, nie in die Konfiguration geschrieben
 * (ADR 0016): lange Pfade unter Windows (anderswo bedeutungslos), für alle
 * Befehle, die Ordner von Worktrees anfassen.
 */
const WORKTREE = ['-c', 'core.longpaths=true', 'worktree'] as const

/** Ein voller Hash in Kleinbuchstaben, wie `worktree list` ihn nennt (SHA-1 oder SHA-256). */
const FULL_HASH = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/

/** Ein Name, den `git` als Option lesen könnte, startet kein `git` (`ref-name.ts`). */
const REFUSED: GitRun = { reason: 'refused' }

export function gitCliOn(platform: Pick<HostPlatform, 'runGit'>): GitCli {
  const inRepo = (repo: string, args: readonly string[], timeoutMs = GIT_TIMEOUT_MS) =>
    platform.runGit(args, { cwd: repo, timeoutMs })
  /** Wie `inRepo`, aber nur, wenn jeder Name von Branch, Basis oder Commit sicher ist. */
  const withRefs = (refs: readonly string[], run: () => Promise<GitRun>) =>
    refs.every(isSafeRefName) ? run() : Promise.resolve(REFUSED)
  const review = (folder: string, range: string[], paths: readonly string[]) =>
    paths.length > 0 && paths.length <= 2 && paths.every(reviewPath)
      ? inRepo(folder, [
          '--literal-pathspecs',
          'diff',
          '--no-color',
          '--no-ext-diff',
          '--no-textconv',
          ...range,
          '--',
          ...paths
        ])
      : Promise.resolve(REFUSED)
  // ADR 0021. Nur für den einzelnen Aufruf. Keine Hooks, Signaturen, automatische Stashes oder weiteren Ref-Updates.
  const isolated = [
    '-c',
    'core.hooksPath=/dev/null',
    '-c',
    'core.fsmonitor=false',
    '-c',
    'commit.gpgSign=false',
    '-c',
    'rebase.updateRefs=false',
    '-c',
    'protocol.allow=never',
    '-c',
    'submodule.recurse=false'
  ]
  const integrate = (repo: string, hash: string, args: string[]) =>
    FULL_HASH.test(hash)
      ? inRepo(repo, [...isolated, ...args, hash], WORKTREE_WRITE_TIMEOUT_MS)
      : Promise.resolve(REFUSED)
  // Eine leere `--refmap`: Die eingetragenen Refspecs des Nutzers bewegen keine weitere Referenz.
  const fetchOne = (repo: string, from: string, refspec: string) =>
    inRepo(
      repo,
      [
        '-c',
        'core.hooksPath=/dev/null',
        'fetch',
        '--no-tags',
        '--no-prune',
        '--no-recurse-submodules',
        '--no-write-fetch-head',
        '--refmap=',
        '--',
        from,
        refspec
      ],
      WORKTREE_WRITE_TIMEOUT_MS
    )
  return {
    guarded: (current, validate, timedOut) =>
      gitCliOn({
        runGit: async (args, options) => {
          const result = await platform.runGit(args, { ...options, beforeStart: { current, validate } })
          if ('reason' in result && result.reason === 'timeout') timedOut()
          return result
        }
      }),
    ...gitWriteOn(platform),
    ...gitBarCommands(inRepo),
    checkUpstream: (repo, remote, ref) =>
      withRefs([remote, ref], () => inRepo(repo, ['ls-remote', '--exit-code', '--refs', '--', remote, ref])),
    upstream: (repo) =>
      inRepo(repo, [
        'for-each-ref',
        '--format=%(HEAD)%00%(refname)%00%(upstream:remotename)%00%(upstream:remoteref)',
        'refs/heads'
      ]),
    fetch: (repo, remote) =>
      withRefs([remote], () =>
        inRepo(
          repo,
          [
            '-c',
            'core.hooksPath=/dev/null',
            'fetch',
            '--prune',
            '--no-prune-tags',
            '--no-recurse-submodules',
            '--no-write-fetch-head',
            '--',
            remote
          ],
          WORKTREE_WRITE_TIMEOUT_MS
        )
      ),
    fetchBranch: (repo, remote, branch) =>
      withRefs([remote, branch], () =>
        fetchOne(repo, remote, `+refs/heads/${branch}:refs/remotes/${remote}/${branch}`)
      ),
    advanceBranch: (repo, remote, branch) =>
      withRefs([remote, branch], () => fetchOne(repo, '.', `refs/remotes/${remote}/${branch}:refs/heads/${branch}`)),
    remoteTip: (repo, remote, branch) =>
      withRefs([remote, branch], () =>
        inRepo(repo, ['rev-parse', '--verify', '--quiet', 'refs/remotes/' + remote + '/' + branch + '^{commit}'])
      ),
    fastForward: (repo, commit) =>
      commit !== undefined && !FULL_HASH.test(commit)
        ? Promise.resolve(REFUSED)
        : inRepo(
            repo,
            [...isolated, 'merge', '--ff-only', '--no-autostash', '--no-overwrite-ignore', commit ?? '@{upstream}'],
            WORKTREE_WRITE_TIMEOUT_MS
          ),
    effectiveRoot: (repo) => inRepo(repo, ['rev-parse', '--show-toplevel']),
    pushRemotes: (repo) => inRepo(repo, ['remote', '-v']),
    pushConfig: (repo, remote) =>
      remote === undefined
        ? inRepo(repo, ['config', '-z', '--get', 'push.default'])
        : withRefs([remote], () => inRepo(repo, ['config', '-z', '--get-all', 'remote.' + remote + '.push'])),
    containsCommit: (repo, ancestor, head) =>
      FULL_HASH.test(ancestor) && FULL_HASH.test(head)
        ? inRepo(repo, ['--no-replace-objects', 'merge-base', '--is-ancestor', ancestor, head])
        : Promise.resolve(REFUSED),
    pushTargets: (repo) =>
      inRepo(repo, [
        'for-each-ref',
        '--format=%(HEAD)%00%(refname)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(push:remotename)%00%(push:remoteref)%00%(objectname)',
        'refs/heads'
      ]),
    pushUrls: (repo, remote, write) =>
      withRefs([remote], () => inRepo(repo, ['remote', 'get-url', ...(write ? ['--push'] : []), '--all', remote])),
    panelCommitInfo: (repo, hash) =>
      FULL_HASH.test(hash)
        ? inRepo(repo, ['--no-replace-objects', 'show', '--no-show-signature', '-s', '--format=%P%x00%B', hash, '--'])
        : Promise.resolve(REFUSED),
    panelCommitDelta: (repo, base, hash) =>
      FULL_HASH.test(hash) && (base === '(initial)' || FULL_HASH.test(base))
        ? inRepo(repo, ['--no-replace-objects', ...(base === '(initial)' ? rootDelta(hash) : stagedArgs(base, hash))])
        : Promise.resolve(REFUSED),
    publishedRefs: (repo, hash) =>
      FULL_HASH.test(hash)
        ? inRepo(repo, ['for-each-ref', '--count=1', '--format=%(refname)', '--contains=' + hash, 'refs/remotes'])
        : Promise.resolve(REFUSED),
    setTracking: (repo, branch, remote, target) =>
      withRefs([branch, remote, target], () =>
        inRepo(repo, ['branch', '--set-upstream-to=' + remote + '/' + target, '--', branch])
      ),
    workflowSafe: (repo) =>
      inRepo(repo, [
        'config',
        '--includes',
        '--show-scope',
        '--name-only',
        '--get-regexp',
        '^(core\\.(worktree|fsmonitor|hookspath)|filter\\.|merge\\..*\\.driver|diff\\.external|core\\.sshcommand|includeif\\.|branch\\..*\\.mergeoptions|remote\\..*\\.promisor)'
      ]),
    workflowTip: (repo, branch) =>
      withRefs([branch], () =>
        inRepo(repo, ['rev-parse', '--verify', '--quiet', 'refs/heads/' + branch + '^{commit}'])
      ),
    workflowIndex: (repo, head) =>
      FULL_HASH.test(head)
        ? inRepo(repo, ['--no-replace-objects', ...isolated, ...stagedArgs(head)])
        : Promise.resolve(REFUSED),
    workflowCommit: (repo, message, index, allowed) => workflowCommit(platform, repo, message, index, allowed),
    workflowMerge: (repo, hash) =>
      integrate(repo, hash, ['merge', '--no-edit', '--no-autostash', '--no-overwrite-ignore', '--no-gpg-sign']),
    workflowRebase: (repo, hash) => integrate(repo, hash, ['rebase', '--no-autostash', '--no-gpg-sign']),
    version: () => platform.runGit(['--version'], { timeoutMs: GIT_TIMEOUT_MS }),
    status: (folder, purpose) =>
      inRepo(folder, purpose === 'removal' ? [...STATUS_ARGS, '--untracked-files=all'] : STATUS_ARGS),
    head: (repo) => inRepo(repo, ['rev-parse', '--verify', '--quiet', 'HEAD']),
    headEntry: (repo, path) =>
      is(markdownPath, path)
        ? inRepo(repo, [
            '--no-lazy-fetch',
            '--no-replace-objects',
            '--literal-pathspecs',
            'ls-tree',
            '-zl',
            'HEAD',
            '--',
            path
          ])
        : Promise.resolve(REFUSED),
    readBlob: (repo, object) =>
      FULL_HASH.test(object)
        ? inRepo(repo, ['--no-lazy-fetch', '--no-replace-objects', 'cat-file', 'blob', object])
        : Promise.resolve(REFUSED),
    currentBranch: (repo) => inRepo(repo, ['symbolic-ref', '--quiet', '--short', 'HEAD']),
    listBranches: (repo) => inRepo(repo, ['for-each-ref', '--format=%(refname)', 'refs/heads']),
    addWorktree: (repo, { path, branch, base, existing }, signal) =>
      withRefs([branch, base], () => {
        const from = existing
          ? ['--lock', '--', path, branch]
          : ['--no-track', '--lock', '-b', branch, '--', path, base]
        const options = { cwd: repo, timeoutMs: WORKTREE_WRITE_TIMEOUT_MS, signal }
        return platform.runGit([...WORKTREE, 'add', ...from], options)
      }),
    listWorktrees: (repo) => inRepo(repo, [...WORKTREE, 'list', '--porcelain']),
    trackedInbox: (repo) => inRepo(repo, ['ls-files', '--cached', '-z', '--', '.minimap/chats/']),
    countCommits: (repo, base, branch) =>
      withRefs([base, branch], () => inRepo(repo, ['rev-list', '--count', `${base}..${branch}`, '--'])),
    committedPaths: (repo, base, branch, folder) =>
      withRefs([base, branch], () =>
        inRepo(repo, [
          '--literal-pathspecs',
          'diff',
          '--name-only',
          '-z',
          '--no-renames',
          `${base}...${branch}`,
          '--',
          folder
        ])
      ),
    commitLog: (repo, base, branch) =>
      withRefs([base, branch], () =>
        inRepo(repo, [
          'log',
          '--no-color',
          // `log.showSignature` in der Konfiguration schriebe sonst Zeilen von gpg in die Ausgabe.
          '--no-show-signature',
          '-z',
          `--max-count=${MAX_DETAIL_COMMITS}`,
          '--format=%H%x00%an%x00%at%x00%s',
          `${base}..${branch}`,
          '--'
        ])
      ),
    branchPatch: (repo, base, branch, paths) =>
      withRefs([base, branch], () => review(repo, ['-M', base + '...' + branch], paths)),
    openPatch: (folder, paths) => review(folder, ['HEAD'], paths),
    changedFiles: (repo, base, branch, mode) =>
      withRefs([base, branch], () =>
        inRepo(repo, [
          ...(mode === 'endpoints' ? ['--no-lazy-fetch', '--no-replace-objects'] : []),
          'diff',
          '--no-color',
          '--no-ext-diff',
          '--no-textconv',
          '-z',
          '--raw',
          '--numstat',
          '-M',
          mode === 'endpoints' ? `${base}..${branch}` : `${base}...${branch}`,
          '--'
        ])
      ),
    fileDiff: (folder, against, paths) => {
      const diff = (range: string) =>
        inRepo(folder, [
          ...(against !== 'HEAD' && against.endpoints ? ['--no-lazy-fetch', '--no-replace-objects'] : []),
          '--literal-pathspecs',
          'diff',
          '--no-color',
          '--no-ext-diff',
          '--no-textconv',
          '-M',
          range,
          '--',
          ...paths
        ])
      if (paths.length === 0 || paths.includes('')) return Promise.resolve(REFUSED)
      if (against === 'HEAD') return diff('HEAD')
      const { base, branch } = against
      return withRefs([base, branch], () => diff(against.endpoints ? `${base}..${branch}` : `${base}...${branch}`))
    },
    isMerged: (repo, branch, base) =>
      withRefs([branch, base], () => inRepo(repo, ['merge-base', '--is-ancestor', '--', branch, base])),
    sameContent: (repo, base, branch, paths) =>
      paths.length === 0
        ? Promise.resolve(REFUSED)
        : withRefs([base, branch], () =>
            inRepo(repo, [
              '--literal-pathspecs',
              'diff',
              '--quiet',
              '--no-ext-diff',
              '--no-textconv',
              base,
              branch,
              '--',
              ...paths
            ])
          ),
    unlockWorktree: (repo, path) => inRepo(repo, [...WORKTREE, 'unlock', '--', path]),
    lockWorktree: (repo, path) => inRepo(repo, [...WORKTREE, 'lock', '--', path]),
    // Auch Git selbst muss Dateien sehen, die seit unserer Prüfung dazugekommen sind.
    removeWorktree: (repo, path) =>
      inRepo(
        repo,
        ['-c', 'status.showUntrackedFiles=all', ...WORKTREE, 'remove', '--', path],
        WORKTREE_WRITE_TIMEOUT_MS
      ),
    // Nur für einen selbst halb angelegten Worktree ohne eigene Commits (worktree-management/17, Q42).
    forceRemoveWorktree: (repo, path) =>
      inRepo(repo, [...WORKTREE, 'remove', '--force', '--', path], WORKTREE_WRITE_TIMEOUT_MS),
    deleteBranch: (repo, branch) => withRefs([branch], () => inRepo(repo, ['branch', '-d', '--', branch])),
    // Nur für den halben oder eben abgebrochenen Worktree ohne Commits (Q40, Q42); wer ihn ruft, prüft das vorher.
    forceDeleteBranch: (repo, branch) => withRefs([branch], () => inRepo(repo, ['branch', '-D', '--', branch])),
    // Nur nach bestätigtem Squash-Merge und nur, wenn der Branch noch dort steht (Q37).
    deleteBranchAt: (repo, branch, tip) =>
      FULL_HASH.test(tip)
        ? withRefs([branch], () => inRepo(repo, ['update-ref', '--no-deref', '-d', '--', `refs/heads/${branch}`, tip]))
        : Promise.resolve(REFUSED),
    pruneWorktrees: (repo) => inRepo(repo, [...WORKTREE, 'prune']),
    listIgnored: (repo) =>
      inRepo(repo, [
        'ls-files',
        '--others',
        '--ignored',
        '--exclude-standard',
        '--directory',
        '--no-empty-directory',
        '-z'
      ])
  }
}
