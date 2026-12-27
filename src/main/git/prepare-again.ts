/**
 * „Vorbereiten“ an einem Worktree, dessen Vorbereitung nicht bis zum Ende lief
 * (worktree-management/20, Spec Q34, Q40): dieselbe Vorbereitung wie beim
 * Anlegen (`createWorktreePreparation`, Dateien nach `.worktreeinclude`, dann
 * die Befehle nach Zustimmung), mit den Variablen des Worktrees. Vorher frisch
 * geprüft: Das Fenster kennt den Worktree, sein Ordner ist da, er ist nicht
 * vorbereitet, und nichts hält ihn (`heldAtAll`, auch keine freie Session).
 * Je Worktree höchstens eine zugleich. Nur wenn sie bis zum Ende lief, gilt er
 * als vorbereitet. Nie eine Ausnahme aus der Vorbereitung: ein Grund.
 */
import type { AgentWorktree } from '../../shared/git/worktree-agent'
import { heldAtAll } from '../../shared/git/worktree-holds'
import {
  prepareAgainAnswer,
  type PREPARE_AGAIN_REASONS,
  type PrepareAgainAnswer
} from '../../shared/git/worktree-preparation'
import { folderKey, type PathPlatform } from '../../shared/path-containment'
import type { WorktreeFiles } from '../ports/git-files'
import type { WorktreePreparation } from './prepare-worktree'
import { holdsIn, type WorktreeActivity } from './worktree-holds'

/** Was „Vorbereiten“ braucht: die Worktrees der Umgebung mit ihrem Gedächtnis und die Vorbereitung selbst. */
interface PrepareAgainParts {
  worktrees: {
    rootsOf(environmentPath: string): readonly string[]
    isPrepared(environmentPath: string, worktreePath: string): boolean
    markPrepared(environmentPath: string, worktreePath: string, prepared: boolean): void
    agentWorktreeOf(environmentPath: string, worktreePath: string): Promise<AgentWorktree>
  }
  prepare: WorktreePreparation['prepare']
  files: Pick<WorktreeFiles, 'kind'>
  platform: PathPlatform
}

/** Wohin „Vorbereiten“ berichtet: den Schritt, die gerade zugelassenen Befehle (Q34) und das Signal von „Abbrechen“. */
interface PrepareAgainReport {
  permitted?: ((folder: string) => boolean) | undefined
  branch?: string | undefined
  phase(step: 'copying' | 'setup'): void
  approved?: readonly string[] | undefined
  signal?: AbortSignal | undefined
}

type Refusal = Exclude<(typeof PREPARE_AGAIN_REASONS)[number], 'busy' | 'cancelled'>

export function createPrepareAgain({ worktrees, prepare, files, platform }: PrepareAgainParts) {
  /** Die Worktrees, deren Vorbereitung gerade läuft, als Schlüssel. */
  const running = new Set<string>()

  const held = async (environmentPath: string, path: string, activity: WorktreeActivity): Promise<boolean> =>
    heldAtAll(await holdsIn(environmentPath, activity, platform)(path))

  /** Warum nicht, frisch gelesen; `undefined`: Es darf. */
  async function refusal(
    environmentPath: string,
    path: string,
    activity: WorktreeActivity
  ): Promise<Refusal | undefined> {
    if (!worktrees.rootsOf(environmentPath).includes(path)) return 'unknown'
    if ((await files.kind(path)) !== 'directory') return 'missing'
    if (worktrees.isPrepared(environmentPath, path)) return 'prepared'
    return (await held(environmentPath, path, activity)) ? 'held' : undefined
  }

  return {
    /** Läuft gerade die Vorbereitung des Worktrees `path`? Dann hält sie ihn wie ein Start (worktree-management/20). */
    isPreparing: (path: string): boolean => running.has(folderKey(path, platform)),
    held,
    /** Bereitet den Worktree `path` der Umgebung vor; `activity` sagt, was ihn hält. */
    async run(
      environmentPath: string,
      path: string,
      activity: WorktreeActivity,
      { phase, approved, signal, permitted, branch }: PrepareAgainReport
    ): Promise<PrepareAgainAnswer> {
      const key = folderKey(path, platform)
      if (running.has(key)) return { ok: false, reason: 'busy' }
      running.add(key)
      try {
        const refused = await refusal(environmentPath, path, activity)
        if (refused && refused !== 'prepared') return { ok: false, reason: refused }
        const worktree = await worktrees.agentWorktreeOf(environmentPath, path)
        if (permitted && !permitted(path)) return { ok: false, reason: 'denied' }
        if (branch && branch !== worktree.branch) return { ok: false, reason: 'unknown' }
        if (refused) return { ok: false, reason: refused }
        const prepared = await prepare(environmentPath, path, worktree, {
          phase,
          // Die Ausgabe der Befehle zeigt nur der Aufbau einer Session.
          output: () => {},
          approved,
          permitted,
          signal
        })
        if (prepared.ok) worktrees.markPrepared(environmentPath, path, true)
        return prepareAgainAnswer(prepared)
      } finally {
        running.delete(key)
      }
    }
  }
}
