/**
 * Die Lesebefehle der Git-Leiste (git/06, ADR 0022) zum Port `GitBarCli`:
 * alle mit `--no-optional-locks`, keiner startet ein Programm aus der
 * Konfiguration, keiner holt vom Remote. Ein Commit geht nur als voller Hash an
 * `git`, eine Datei nur nach `--` und mit `--literal-pathspecs`.
 */
import { isSafeRefName } from '../../../shared/git/ref-name'
import { inspectRepository, scopedHistory } from './explore'
import { LOCAL_BRANCHES_FORMAT, REMOTE_BRANCHES_FORMAT } from '../../../shared/git/branches'
import { MESSAGE_FORMAT } from '../../../shared/git/commit-details'
import { HISTORY_FORMAT, isFullHash, MAX_HISTORY_COMMITS, MAX_MERGED_COMMITS } from '../../../shared/git/history'
import { STASH_LIST_FORMAT } from '../../../shared/git/stashes'
import type { GitBarCli, GitRun } from '../../ports/git-cli'

/** Startet `git` im Hauptordner mit den Argumenten. */
type InRepo = (repo: string, args: readonly string[]) => Promise<GitRun>

const REFUSED: GitRun = { reason: 'refused' }

/** Nur lesen, nichts sperren; Diffs ohne Farben, ohne externes Programm, ohne Umwandlung. */
const READ = ['--no-optional-locks', '--no-replace-objects'] as const
const LOG = ['log', '--no-color', '--no-show-signature', '-z'] as const
const DIFF_OPTIONS = ['--no-color', '--no-ext-diff', '--no-textconv'] as const
/** Ohne das zeigte `-m` einen Merge so, wie `log.diffMerges` es einstellt; Git vor 2.31 kennt den Schlüssel nicht und überliest ihn. */
const MERGES = ['-c', 'log.diffMerges=separate'] as const
/**
 * Ein Merge zählt gegen seinen ersten Elter, wie auf der Linie des Branches, die
 * Wurzel gegen nichts, auch bei `log.showRoot=false`. Ohne die Zeilen von gpg,
 * die `log.showSignature` davor schriebe.
 */
const SHOW = ['show', ...DIFF_OPTIONS, '--no-show-signature', '--root', '-m', '--first-parent'] as const

/** Nur volle Hashes starten `git`; jeder andere Name könnte eine Option sein. */
const withHashes = (hashes: readonly string[], run: () => Promise<GitRun>): Promise<GitRun> =>
  hashes.every(isFullHash) ? run() : Promise.resolve(REFUSED)

/** Ohne Pfad startet kein Diff: Er zeigte sonst alle Dateien. */
const withPaths = (paths: readonly string[], run: () => Promise<GitRun>): Promise<GitRun> =>
  paths.length > 0 && paths.every((path) => path !== '') ? run() : Promise.resolve(REFUSED)

export function gitBarCommands(inRepo: InRepo): GitBarCli {
  const cached = (staged: boolean) => (staged ? ['--cached'] : [])
  return {
    inspectRepository: (repo, query) => inspectRepository(inRepo, repo, query),
    history: (repo, count, scope) =>
      scope
        ? scopedHistory(inRepo, repo, count, scope)
        : inRepo(repo, [
            ...READ,
            ...LOG,
            '--first-parent',
            `--max-count=${Math.max(1, Math.min(MAX_HISTORY_COMMITS + 1, Math.floor(count)))}`,
            `--format=${HISTORY_FORMAT}`,
            'HEAD',
            '--'
          ]),
    mergedCommits: (repo, base, merged) =>
      withHashes([base, merged], () =>
        inRepo(repo, [
          ...READ,
          ...LOG,
          `--max-count=${MAX_MERGED_COMMITS}`,
          `--format=${HISTORY_FORMAT}`,
          `${base}..${merged}`,
          '--'
        ])
      ),
    commitMessage: (repo, hash) =>
      withHashes([hash], () =>
        inRepo(repo, [
          ...READ,
          'show',
          '-s',
          '--no-color',
          '--no-show-signature',
          '-z',
          `--format=${MESSAGE_FORMAT}`,
          hash,
          '--'
        ])
      ),
    commitFiles: (repo, hash) =>
      withHashes([hash], () =>
        inRepo(repo, [...READ, ...MERGES, ...SHOW, '-z', '--raw', '--numstat', '-M', '--format=', hash, '--'])
      ),
    commitPatch: (repo, hash, paths) =>
      withHashes([hash], () =>
        withPaths(paths, () =>
          inRepo(repo, [...READ, ...MERGES, '--literal-pathspecs', ...SHOW, '-M', '--format=', hash, '--', ...paths])
        )
      ),
    workingFiles: (repo, staged) =>
      inRepo(repo, [...READ, 'diff', ...cached(staged), ...DIFF_OPTIONS, '-z', '--raw', '--numstat', '-M', '--']),
    workingPatch: (repo, staged, paths) =>
      withPaths(paths, () =>
        inRepo(repo, [...READ, '--literal-pathspecs', 'diff', ...cached(staged), ...DIFF_OPTIONS, '-M', '--', ...paths])
      ),
    stagedDiff: (repo) => inRepo(repo, [...READ, 'diff', '--cached', ...DIFF_OPTIONS, '-M', '--']),
    stashList: (repo) => inRepo(repo, [...READ, 'stash', 'list', '-z', '--no-color', `--format=${STASH_LIST_FORMAT}`]),
    stashFiles: (repo, hash) =>
      withHashes([hash], () =>
        inRepo(repo, [...READ, 'stash', 'show', ...DIFF_OPTIONS, '-z', '--raw', '--numstat', '-M', hash])
      ),
    localBranches: (repo) =>
      inRepo(repo, [
        ...READ,
        'for-each-ref',
        '--sort=-committerdate',
        `--format=${LOCAL_BRANCHES_FORMAT}`,
        'refs/heads'
      ]),
    remoteBranches: (repo, remote = 'origin') =>
      !isSafeRefName(remote)
        ? Promise.resolve(REFUSED)
        : inRepo(repo, [
            ...READ,
            'for-each-ref',
            '--sort=-committerdate',
            `--format=${REMOTE_BRANCHES_FORMAT}`,
            'refs/remotes/' + remote
          ])
  }
}
