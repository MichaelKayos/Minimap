import { jsonReviews } from '@src/main/adapters/app-data/review-profile'
import { jsonBoardConfig } from '@src/main/adapters/app-data/board-config'
import { jsonWorktrees } from '@src/main/adapters/app-data/worktree-profile'
/**
 * Die echte Umsetzung des Ports `Git` (`assembleGit` aus der Erweiterung Git, architecture/134) über Ersätze der rohen
 * Ports: Eine Lage der Konformitätssuite wird zu Antworten von `GitCli`, so wie `git` sie gäbe. Liegt unter `tests/`,
 * weil die Spiegel der Unit-Tests die Erweiterung nicht importieren dürfen.
 */
import { assembleGit } from '../../src/main/ipc/plugins/git-assembly'
import type { Git } from '../../src/main/ports/git'
import type { GitRun } from '../../src/main/ports/git-cli'
import type { GitFiles, PreparationFiles, WorktreeFiles } from '../../src/main/ports/git-files'
import { memoryAppData } from '../fakes/app-data'
import { fakeFileWatcher } from '../fakes/file-watcher'
import { fakeGitCli, gitOutput } from '../fakes/git-cli'
import { memoryFiles } from '../fakes/memory-files'
import { fakeSetupShell } from '../fakes/setup-shell'
import { fakeWorktreeFiles } from '../fakes/worktree-files'
import type { GitScene } from './conformance'

const missing: GitRun = { reason: 'missing' }
const exit = (code: number): GitRun => gitOutput('', code)

/** Die Ausgabe von `git diff -z --raw --numstat` für neue Dateien. */
function rawDiff(paths: readonly string[]): string {
  return (
    paths.map((path) => `:000000 100644 0000000 1111111 A\0${path}\0`).join('') +
    paths.map((path) => `1\t0\t${path}\0`).join('')
  )
}

/** Fehlt der Wert in der Lage, fehlt der Befehl; sonst die Antwort zum Wert. */
const answer = <T>(value: T | undefined, of: (value: T) => GitRun): GitRun =>
  value === undefined ? missing : of(value)

/** Eine Zeile wie `git rev-parse`; `null`: Exit 1 (kein Commit, kein Branch). */
const line = (value: string | null): GitRun => (value === null ? exit(1) : gitOutput(value + '\n'))

/** Merge und Rebase: Exit 1 bei einem Konflikt. */
const halted = (conflict: boolean): GitRun => (conflict ? exit(1) : gitOutput(''))

/** Die Antworten von `git` zu einer Lage; ohne `git` fehlt jeder Befehl. */
function cliOf(scene: GitScene) {
  if (scene.installed === false) return fakeGitCli()
  return fakeGitCli({
    head: answer(scene.head, line),
    currentBranch: answer(scene.branch, line),
    workflowSafe: answer(scene.safe, (safe) => (safe ? exit(1) : gitOutput('local\tcore.hookspath\n', 0))),
    isMerged: answer(scene.merged, (merged) => exit(merged ? 0 : 1)),
    changedFiles: answer(scene.changed, (changed) => gitOutput(changed === 'garbage' ? 'kaputt\0' : rawDiff(changed))),
    trackedInbox: answer(scene.tracked, (tracked) => gitOutput(tracked.map((path) => path + '\0').join(''))),
    workflowMerge: answer(scene.conflict, halted),
    workflowRebase: answer(scene.conflict, halted)
  })
}

/** Der Git-Ordner ohne jede Datei: kein Repository über keinem Ordner. */
function emptyGitFiles(): GitFiles & WorktreeFiles & PreparationFiles {
  return {
    ...fakeWorktreeFiles([]),
    kind: async () => undefined,
    readText: async () => undefined
  } as unknown as GitFiles & WorktreeFiles & PreparationFiles
}

/** Der Port, wie die App ihn baut, über die Antworten der Lage. */
export function realGit(scene: GitScene, cli = cliOf(scene)): Git {
  return gitAssembly(cli).git
}

export function gitAssembly(cli = cliOf({})) {
  const { appData } = memoryAppData()
  return assembleGit({
    gitCli: cli,
    gitFiles: emptyGitFiles(),
    setupShell: fakeSetupShell(),
    platform: { id: 'linux' },
    files: memoryFiles({}),
    watcher: fakeFileWatcher(),
    reviewProfile: jsonReviews(appData),
    boardConfig: jsonBoardConfig(appData),
    worktreeProfile: jsonWorktrees(appData),
    log: { info: () => undefined, warn: () => undefined, error: () => undefined } as never,
    rootsChanged: () => undefined,
    occupied: async () => () => false
  })
}
