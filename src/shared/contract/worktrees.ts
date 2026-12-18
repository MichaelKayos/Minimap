/**
 * Vertrag für den Bereich Worktrees (erweiterungen/08): die Verwaltung der Worktrees, aus dem Bereich Git gelöst,
 * mit den alten Kanälen (`git.clean-up` …). Ansicht eines Worktrees (worktree-management/16, 34), „Im Explorer
 * öffnen“ (09), Aufräumen, Entfernen und Eintrag entfernen (11, 17, 18). Gehört zur Kern-Erweiterung „Worktrees“
 * (`src/shared/plugins/worktrees/`); Anlegen, Vorbereiten, Diff und die Liste der Worktrees bleiben im Bereich Git.
 */
import * as v from 'valibot'
import { CLEAN_UP_REASONS, DELETE_BRANCH_REASONS, REMOVE_ENTRIES_REASONS } from '../git/worktree-cleanup'
import { REMOVE_WORKTREE_REASONS } from '../git/worktree-remove'
import { WORKTREE_COMMIT_REASONS, type WorktreeCommit } from '../git/worktree-details'
import { committedFiles, count, gitMessage, opened, worktreePath } from './git'
import { fullHash, filledPath, sessionId } from './values'
import { none, request, schemaOf } from './define'

/** Was ein aufgeklappter Commit der Liste zeigt (worktree-management/34). */
const commit = schemaOf<WorktreeCommit>()(v.object({ body: v.string(), files: committedFiles, fileCount: count }))

const branchName = v.nullable(v.string())

/**
 * Der Worktree und die freien Sessions, die die Rückfrage unter „Wird beendet“
 * nannte (worktree-management/18, Q38): Nur sie beendet der Hauptprozess.
 */
const worktreeWithEnding = v.object({
  path: worktreePath.entries.path,
  end: v.exactOptional(v.pipe(v.array(sessionId), v.maxLength(200)))
})

export const worktrees = {
  /**
   * „Im Explorer öffnen“ (worktree-management/09): öffnet den Hauptordner oder
   * einen Worktree der Umgebung dieses Fensters im Dateimanager des Systems.
   * `unknown`: weder der Hauptordner noch ein Worktree, den das Fenster gerade
   * beobachtet; `failed`: Das System öffnete ihn nicht.
   */
  openFolder: request('git.open-folder', {
    in: v.object({ path: v.pipe(v.string(), v.minLength(1)) }),
    out: opened
  }),
  /**
   * Nachricht und Dateien eines Commits aus der Liste der Ansicht
   * (worktree-management/34), nur lesend, je Hash einmal gelesen. Der
   * Hauptprozess nimmt nur Hashes, die er selbst für diesen Worktree nannte.
   */
  worktreeCommit: request('git.worktree-commit', {
    in: v.object({ worktree: filledPath, hash: fullHash }),
    out: v.variant('ok', [
      v.object({ ok: v.literal(true), ...commit.entries }),
      v.object({ ok: v.literal(false), reason: v.picklist(WORKTREE_COMMIT_REASONS) })
    ]),
    reads: true
  }),
  /**
   * Was die Rückfrage beim Aufräumen nennt (worktree-management/11, Q25):
   * Ordner, Branch und die ignorierten und nicht verfolgten Dateien im Worktree.
   * `unknown`: kein Worktree der Umgebung dieses Fensters; `git`: Git sagte nichts Lesbares.
   */
  cleanUpPreview: request('git.clean-up-preview', {
    in: worktreePath,
    out: v.variant('ok', [
      v.object({
        ok: v.literal(true),
        path: v.string(),
        branch: branchName,
        ignored: v.array(v.string()),
        untracked: v.array(v.string())
      }),
      v.object({ ok: v.literal(false), reason: v.picklist(['unknown', 'git']) })
    ]),
    reads: true
  }),
  /**
   * „Aufräumen“ nach der Rückfrage (Q17, Q25): Sperre lösen, `worktree remove`
   * ohne `--force`, `branch -d`, nach einem Squash-Merge `branch -D` (Q37).
   * Vorher beendet er die freien Sessions aus `end` (Q38). Die Gründe:
   * `CLEAN_UP_REASONS`; bei `branch-kept` mit Git's erster Zeile zu `branch -d`.
   */
  cleanUp: request('git.clean-up', {
    in: worktreeWithEnding,
    out: v.variant('ok', [
      v.object({ ok: v.literal(true) }),
      v.object({ ok: v.literal(false), reason: v.picklist(CLEAN_UP_REASONS), gitMessage })
    ])
  }),
  /**
   * „Worktree entfernen …“ nach der Rückfrage (worktree-management/17, Q36):
   * Sperre lösen, `worktree remove` ohne `--force`; der Branch bleibt. Die
   * Rückfrage liest `cleanUpPreview`; vorher endet, was `end` nennt (Q38). Die
   * Gründe: `REMOVE_WORKTREE_REASONS`.
   */
  removeWorktree: request('git.remove-worktree', {
    in: worktreeWithEnding,
    out: v.variant('ok', [
      v.object({ ok: v.literal(true) }),
      v.object({ ok: v.literal(false), reason: v.picklist(REMOVE_WORKTREE_REASONS), gitMessage })
    ])
  }),
  /**
   * „Branch löschen …“ nach `branch-kept` (worktree-management/18): nur ein
   * Branch, den Aufräumen in diesem Lauf stehen ließ, und nur mit `branch -d`.
   * Die Gründe: `DELETE_BRANCH_REASONS`; bei `refused` mit Git's erster Zeile.
   */
  deleteKeptBranch: request('git.delete-kept-branch', {
    in: v.object({ branch: v.pipe(v.string(), v.minLength(1), v.maxLength(1024)) }),
    out: v.variant('ok', [
      v.object({ ok: v.literal(true) }),
      v.object({ ok: v.literal(false), reason: v.picklist(DELETE_BRANCH_REASONS), gitMessage })
    ])
  }),
  /** Was die Rückfrage bei „Eintrag entfernen …“ nennt (Q30): alle Einträge, die verschwinden, und ihre Branches. */
  removeEntriesPreview: request('git.remove-entries-preview', {
    in: none,
    out: v.variant('ok', [
      v.object({ ok: v.literal(true), entries: v.array(v.object({ path: v.string(), branch: branchName })) }),
      v.object({ ok: v.literal(false), reason: v.picklist(REMOVE_ENTRIES_REASONS) })
    ]),
    reads: true
  }),
  /**
   * „Eintrag entfernen …“ nach der Rückfrage (Q30): die eigenen Sperren lösen,
   * `worktree prune`, nur wenn es genau die bestätigten Einträge sind. Branches bleiben.
   */
  removeEntries: request('git.remove-entries', {
    in: v.object({
      paths: v.pipe(v.array(v.pipe(v.string(), v.minLength(1), v.maxLength(4096))), v.minLength(1), v.maxLength(1000))
    }),
    out: v.variant('ok', [
      v.object({ ok: v.literal(true) }),
      v.object({ ok: v.literal(false), reason: v.picklist(REMOVE_ENTRIES_REASONS) })
    ])
  })
}
