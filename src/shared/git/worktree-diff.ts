/**
 * Der Diff einer Datei aus der Ansicht eines Worktrees (worktree-management/30,
 * ADR 0016): welche Datei gemeint ist, womit verglichen wird und was der
 * Hauptprozess dazu sagt. Die Zeilen liest `diff-lines.ts`.
 */
import type { GitPatch } from './git-bar'
import type { LineCount } from './working-changes'
import type { UncommittedChange } from './worktree-details'

/**
 * Womit verglichen wird, zugleich die Liste, aus der die Datei stammt: `branch`
 * der Branch seit der Abzweigung von der Basis („Geänderte Dateien“),
 * `uncommitted` die Arbeitskopie gegen `HEAD` („Offene Änderungen“), `commit`
 * ein Commit der Liste gegen seinen ersten Elter (34), mit vollem Hash.
 */
export type WorktreeComparison = { kind: 'branch' } | { kind: 'uncommitted' } | { kind: 'commit'; hash: string }

/** Der Commit eines Vergleichs; `null`, wenn er keinen einzelnen meint. */
export const commitOf = (comparison: WorktreeComparison): string | null =>
  comparison.kind === 'commit' ? comparison.hash : null

/** Eine Datei einer Liste der Ansicht. Den alten Pfad und die Art kennt nur der Hauptprozess, aus seiner eigenen Liste. */
export interface WorktreeDiffTarget {
  /** Der Worktree, wie Git ihn nennt; `null` der Hauptordner. */
  worktree: string | null
  comparison: WorktreeComparison
  path: string
}

/** Ob zwei Ziele denselben Diff meinen. */
export const sameWorktreeDiff = (a: WorktreeDiffTarget, b: WorktreeDiffTarget): boolean =>
  a.worktree === b.worktree &&
  a.comparison.kind === b.comparison.kind &&
  commitOf(a.comparison) === commitOf(b.comparison) &&
  a.path === b.path

/**
 * Warum es keinen Diff gibt: `unknown` kein Worktree der Umgebung, `unlisted`
 * die Datei oder ihr Commit steht nicht (mehr) in der Liste, `unreadable` eine nicht verfolgte
 * Datei ließ sich nicht lesen oder führt aus dem Worktree hinaus, `git` Git
 * sagte nichts Lesbares.
 */
export const WORKTREE_DIFF_REASONS = ['unknown', 'unlisted', 'unreadable', 'git'] as const

export type WorktreeDiffReason = (typeof WORKTREE_DIFF_REASONS)[number]

/** Welcher Beobachter nachsah: der Hauptordner hängt am Checkout, jeder Worktree am Beobachter der Worktrees. */
export const LOOK_SOURCES = ['worktrees', 'checkout'] as const

export type LookSource = (typeof LOOK_SOURCES)[number]

export interface WorktreeDiff extends GitPatch {
  change: UncommittedChange
  /** Der alte Pfad bei einer Umbenennung, sonst `null`. */
  from: string | null
  /** Die Zeilen aus der Liste, auch wenn der Diff gekürzt ist; `null`, wenn die Liste keine nennt. */
  lines: LineCount | null
  /** Was verglichen wurde, beim Vergleich `branch`; die Spitze ohne Branch als Commit. */
  range: { base: string; tip: string } | null
}
