/**
 * Die Lesebefehle für Branch und Basis eines Startordners und die Beispielwerte der Vorlagenvariablen
 * (cli-aufrufe/36, 38): nur lesend, eine Teilmenge des rohen Ports `GitCli`. Sessions und Routen nehmen diesen Port,
 * nie `GitCli` selbst (architecture/134).
 */
import type { GitCli } from './git-cli'

/** `currentBranch`, `listBranches` und `remoteBranches` für `{{branch}}` und `{{base}}`. */
export type BranchReads = Pick<GitCli, 'currentBranch' | 'listBranches' | 'remoteBranches'>

/** Dazu die Worktrees, für die Beispielwerte im Katalog der Vorlagenvariablen. */
export type ExampleReads = BranchReads & Pick<GitCli, 'listWorktrees'>
