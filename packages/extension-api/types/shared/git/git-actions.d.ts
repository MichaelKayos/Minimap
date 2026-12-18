// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/**
 * Die schreibenden Aktionen der Git-Leiste (ADR 0022, git-integration/04):
 * was der Nutzer auslösen kann, wie es endet und welche Aktion vorher nach
 * laufenden Sessions fragt (I4). Reine Daten und Entscheidungen; das Starten
 * von `git` tut der Hauptprozess (`src/main/git/git-actions.ts`).
 */
import type { CommitReview } from './working-changes';
/** Ein Ziel auf dem Remote: Name des Remotes und des Branches dort. */
interface RemoteBranch {
    remote: string;
    branch: string;
}
/** Eine Operation, die ein Pull mit Merge oder Rebase offen lassen kann (I9). */
export type OpenOperation = 'merge' | 'rebase';
/** Wie ein Pull zusammenführt (I8): erst nur vorspulen, sonst Merge oder Rebase nach Wahl. */
export type PullMode = 'ff-only' | 'merge' | 'rebase';
/** Alte Positionsaufträge ohne Objekt-ID werden im Hauptprozess abgelehnt. */
interface StashAt {
    index: number;
}
/**
 * Jede schreibende Aktion der Leiste. Pfade relativ zum Hauptordner mit `/`,
 * wie `git status` sie nennt; Namen von Branches und Remotes nur, wenn
 * `isSafeRefName` sie annimmt.
 */
export type GitAction = {
    kind: 'stage';
    paths: string[];
} | {
    kind: 'unstage';
    paths: string[];
} | {
    kind: 'commit';
    message: string;
    review?: CommitReview;
    manual?: true;
    publish?: {
        remote?: string;
    };
} | {
    kind: 'amend';
    message?: string;
    review?: CommitReview;
} | {
    kind: 'switch';
    branch: string;
} | {
    kind: 'create-branch';
    branch: string;
}
/** `switch --track <remote>/<branch>` (I25). */
 | ({
    kind: 'track';
} & RemoteBranch)
/** `force`: `branch -D` nach deutlicher Rückfrage (I5). */
 | {
    kind: 'delete-branch';
    branch: string;
    force?: boolean;
}
/** Gemischte Auswahlen brauchen die geprüfte Fassung aus der Vorschau. */
 | {
    kind: 'discard';
    tracked: string[];
    untracked: string[];
    proof?: string;
} | {
    kind: 'stash-push';
    message?: string;
} | ({
    kind: 'stash-apply';
    hash?: string;
} & StashAt) | ({
    kind: 'stash-pop';
    hash?: string;
    proof?: string;
} & StashAt) | ({
    kind: 'stash-drop';
    hash?: string;
    proof?: string;
} & StashAt) | {
    kind: 'abort';
    operation: OpenOperation;
} | {
    kind: 'continue';
    operation: OpenOperation;
} | {
    kind: 'fetch';
} | {
    kind: 'pull';
    mode: PullMode;
} | {
    kind: 'push';
    source?: CommitReview;
}
/** Erster Push eines Branches: `push -u <remote> <branch>` (I14). */
 | ({
    kind: 'push-upstream';
    source?: CommitReview;
} & RemoteBranch)
/** Nur für frühere Aufträge. Der Hauptprozess verweigert Force Push ohne gebundene Freigabe. */
 | {
    kind: 'force-push';
}
/** Frühere Remote-Löschaufträge werden im Hauptprozess verweigert (I19). */
 | ({
    kind: 'delete-remote-branch';
    proof?: string;
    tip?: string;
} & RemoteBranch);
export type GitActionKind = GitAction['kind'];
/** Die Aktionen, die sichtbar in node-pty laufen, weil Git dabei nach einer Anmeldung fragen kann (I6). */
declare const VISIBLE_ACTIONS: readonly ["fetch", "pull", "push", "push-upstream", "force-push", "delete-remote-branch"];
export type VisibleAction = Extract<GitAction, {
    kind: (typeof VISIBLE_ACTIONS)[number];
}>;
/** Läuft die Aktion sichtbar in einem Terminal? */
export declare function isVisibleAction(action: GitAction): action is VisibleAction;
/** Fragt die Aktion vorher nach Sessions, die im Hauptordner arbeiten (I4)? */
export declare function needsSessionGuard(kind: GitActionKind): boolean;
/**
 * Warum eine Aktion nicht gelang, als geschlossene Menge (Ergebnisse statt
 * Ausnahmen):
 * - `refused`: nicht gestartet, ein Name oder Pfad hätte als Option oder Muster gegolten, oder nichts zu tun;
 * - `busy`: In diesem Ordner läuft schon eine schreibende Aktion;
 * - `missing`: kein nutzbares Git oder kein Repo;
 * - `worktree`: Der Ordner ist ein Worktree, keine Aktionen dort (I12);
 * - `failed`: Git endete mit einem Fehler, der keiner der folgenden ist;
 * - `rejected`: Der Remote wies den Push ab (nicht vorspulbar, I22);
 * - `conflict`: Merge, Rebase oder Stash hinterließen Konflikte (I9);
 * - `diverged`: Pull konnte nicht vorspulen, die Branches liefen auseinander (I8);
 * - `no-upstream`: Der Branch hat keinen Upstream (I14);
 * - `not-merged`: `branch -d` verweigerte einen nicht zusammengeführten Branch (I5);
 * - `local-changes`: Änderungen im Arbeitsordner stehen dem Wechsel im Weg (I11);
 * - `cancelled`: „Abbrechen“ beendete den sichtbaren Lauf.
 */
export declare const GIT_ACTION_REASONS: readonly ["refused", "busy", "missing", "worktree", "failed", "rejected", "conflict", "diverged", "no-upstream", "not-merged", "local-changes", "cancelled", "uncertain", "changed-commit", "tracking", "applied-kept", "applied-uncertain", "partial", "no-destination", "index-recovery", "remote-recovery", "deleted-locked", "remote-unsupported"];
export type GitActionReason = (typeof GIT_ACTION_REASONS)[number];
/** Wie eine Aktion endete; bei `failed` und `rejected` mit Git's erster Zeile, nur zum Zeigen. */
export interface DiscardReceipt {
    folder: string;
    saved: string[];
    restored: string[];
    remaining: string[];
}
export type GitActionOutcome = {
    ok: true;
    commit?: string;
    discard?: DiscardReceipt;
} | {
    ok: false;
    reason: GitActionReason;
    gitMessage?: string;
    commitKept?: true;
    changed?: string;
    discard?: DiscardReceipt;
};
export {};
