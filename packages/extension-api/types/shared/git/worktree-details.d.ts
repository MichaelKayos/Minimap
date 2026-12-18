// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
import type { GitAnswer } from './git-availability';
/** So viele Commits liest `git log` höchstens; wie viele es insgesamt sind, sagt `rev-list --count`. */
export declare const MAX_DETAIL_COMMITS = 100;
/**
 * So viele committete Dateien gehen höchstens an die Seite; die Zahl aller kommt mit.
 * So viel, dass der Filter der Ansicht (Q54) praktisch jede findet; gezeigt werden sie in Teilen.
 */
export declare const MAX_DETAIL_FILES = 5000;
/** Ein Commit des Branches, den die Basis nicht hat. `time` in Millisekunden. */
export interface BranchCommit {
    hash: string;
    author: string;
    time: number;
    subject: string;
}
/** Wie sich eine Datei geändert hat; ein Typwechsel zählt als geändert, eine Kopie als neu. */
type FileChange = 'added' | 'modified' | 'deleted' | 'renamed';
export declare const FILE_CHANGES: readonly FileChange[];
/** Eine auf dem Branch seit der Abzweigung committete Datei; ohne Zeilen (`null`) ist sie binär. */
export interface CommittedFile {
    path: string;
    /** Der alte Pfad bei Umbenennung und Kopie, sonst `null`. */
    from: string | null;
    change: FileChange;
    added: number | null;
    deleted: number | null;
}
/** Was mit einer nicht committeten Datei ist: geändert wie oben, nicht verfolgt oder im Konflikt. */
export type UncommittedChange = FileChange | 'untracked' | 'conflict';
export declare const UNCOMMITTED_CHANGES: readonly UncommittedChange[];
/** Ob die Änderung vorgemerkt ist (`git add`): ganz, gar nicht oder teils. */
export type Staging = 'staged' | 'unstaged' | 'partly';
export declare const STAGINGS: readonly Staging[];
/** Eine nicht committete Datei; ein ganz neuer Ordner steht als `name/` da. */
export interface UncommittedFile {
    path: string;
    from: string | null;
    change: UncommittedChange;
    staging: Staging;
}
/** Was die Ansicht eines Worktrees zeigt. Jeder Teil ist `null`, wenn Git dazu nichts Lesbares sagte oder er nicht gilt. */
export interface WorktreeDetails {
    /** Stand des gelesenen Vergleichs. Fehlt bei älteren Antworten und im Hauptordner. */
    head?: string | null | undefined;
    /** Commits des Branches, die der Basis fehlen; den Abstand zurück nennt `WorktreeView.behind`. */
    ahead: number | null;
    /** Die neuesten Commits des Branches seit der Abzweigung, höchstens `MAX_DETAIL_COMMITS`. */
    commits: BranchCommit[] | null;
    /** Die committeten Dateien, höchstens `MAX_DETAIL_FILES`; `fileCount` zählt alle. */
    files: CommittedFile[] | null;
    fileCount: number;
    uncommitted: UncommittedFile[] | null;
}
/**
 * Was ein aufgeklappter Commit der Liste zeigt (worktree-management/34): der Rest
 * der Nachricht ohne die erste Zeile und seine Dateien gegen den ersten Elter,
 * höchstens `MAX_COMMIT_FILES` (`commit-details.ts`): ohne Filter, und viele bleiben im Speicher; `fileCount` zählt alle.
 */
export interface WorktreeCommit {
    body: string;
    files: CommittedFile[];
    fileCount: number;
}
/** Warum nicht: `unknown` keine Umgebung, `unlisted` der Commit steht nicht in der Liste, `git` Git sagte nichts Lesbares. */
export declare const WORKTREE_COMMIT_REASONS: readonly ["unknown", "unlisted", "git"];
export type WorktreeCommitReason = (typeof WORKTREE_COMMIT_REASONS)[number];
/** Warum es keine Ansicht gibt: `unknown` kein Worktree der Umgebung, `git` Git sagte nichts Lesbares. */
export declare const WORKTREE_DETAILS_REASONS: readonly ["unknown", "git"];
export type WorktreeDetailsReason = (typeof WORKTREE_DETAILS_REASONS)[number];
/**
 * Liest `git log -z --format=%H%x00%an%x00%at%x00%s`: Felder und Commits
 * enden je mit `\0`. Ein Betreff enthält weder `\0` noch einen Zeilenumbruch.
 */
export declare function commitLogOf(run: GitAnswer): BranchCommit[] | undefined;
/**
 * Liest `git diff -z --raw --numstat`: erst je Datei ein Eintrag aus `--raw`,
 * dann in derselben Reihenfolge ihre Zeilen aus `--numstat` (`-` bei binären).
 */
export declare function changedFilesOf(run: GitAnswer): CommittedFile[] | undefined;
/**
 * Liest `git status --porcelain=v2 --branch -z`: der Commit von `HEAD` und die
 * Dateien, die geändert, neu oder im Konflikt sind, relativ zum Ordner mit `/`.
 * Ohne die Kopfzeile `# branch.oid` ist es keine solche Ausgabe.
 */
export declare function uncommittedOf(output: string): {
    head: string | null;
    files: UncommittedFile[];
} | undefined;
export {};
