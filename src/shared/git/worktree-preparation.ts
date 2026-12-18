/**
 * Wie Anlegen und Vorbereiten eines neuen Worktrees enden (worktree-management/04,
 * 06): Hier, damit `src/main/git/` sie liefert und `src/main/sessions/` sie
 * liest, ohne dass Sessions Git importieren.
 */

import type { SetupOrigin } from './worktree-setup'

/**
 * Warum kein Worktree entstand: `unavailable` Git taugt hier nicht (mehr),
 * `exists` kein freier Name, `exit` Git lehnte ab (Exit-Code und Meldung im
 * Protokoll, Git's erste Zeile als `gitMessage` unter dem Schritt,
 * worktree-management/17), sonst der Grund des Ports (`missing`, `timeout`,
 * `failed`, `refused`). `cancelled`: abgebrochen (worktree-management/19);
 * Minimap hat den halben Worktree samt Branch wieder entfernt.
 */
export const NEW_WORKTREE_REASONS = [
  'unavailable',
  'exists',
  'exit',
  'missing',
  'timeout',
  'failed',
  'refused',
  'cancelled'
] as const

export type NewWorktreeReason = (typeof NEW_WORKTREE_REASONS)[number]

/**
 * Wie Anlegen scheiterte (worktree-management/17): ein Grund, dazu Git's erste
 * Zeile, wenn es eine gab. `incomplete`: `worktree add` scheiterte oder lief zu
 * lange, aber Git führt den Ordner `worktree` jetzt doch als Worktree; ein
 * neuer Versuch legt dann keinen zweiten an, erst muss dieser weg.
 */
export type NewWorktreeFailure =
  | { reason: NewWorktreeReason; gitMessage?: string }
  | { reason: 'incomplete'; worktree: string; gitMessage?: string }

/**
 * Die Datei des Tickets (relativ zur Umgebung) musste in den neuen Worktree
 * mit (Q15): ließ sie sich kopieren (worktree-management/25)?
 */
export interface TicketCopy {
  path: string
  copied: boolean
}

/**
 * Warum ein Befehl der Vorbereitung kein Ergebnis gab: `missing` die Shell
 * startete nicht, `timeout` Zeitlimit überschritten, `cancelled` abgebrochen,
 * `failed` lief nicht bis zum Ende. Ein Exit-Code ungleich 0 ist ein Ergebnis, kein Grund.
 */
export type SetupRunReason = 'missing' | 'timeout' | 'cancelled' | 'failed'

/**
 * Wie die Vorbereitung scheiterte: beim Kopieren (`ignored`: Git nannte die
 * ignorierten Dateien nicht; `files`: diese ließen sich nicht kopieren), an
 * einem Befehl (Exit-Code oder Grund) oder weil der Nutzer die Befehle für
 * diesen Ordner noch nicht zugelassen hat (`approval`: genau diese, Q34; mit
 * `origins`, woher sie kommen, worktree-management/19). Abgebrochen beim
 * Kopieren: `cancelled`; bei einem Befehl: Grund `cancelled`.
 */
type PrepareFailure =
  | { step: 'setup'; denied: true }
  | { step: 'copy'; ignored: true }
  | { step: 'copy'; files: string[] }
  | { step: 'copy'; cancelled: true }
  | { step: 'setup'; command: string; exitCode: number }
  | { step: 'setup'; command: string; reason: SetupRunReason }
  | { step: 'setup'; approval: string[]; origins?: SetupOrigin[] }

export type PrepareResult = { ok: true } | ({ ok: false } & PrepareFailure)

/** Wurde die Vorbereitung abgebrochen (worktree-management/19), beim Kopieren oder an einem Befehl? */
export const preparationCancelled = (result: PrepareResult): boolean =>
  !result.ok && ('cancelled' in result || ('reason' in result && result.reason === 'cancelled'))

/**
 * Warum „Vorbereiten“ (worktree-management/20) nicht lief oder nicht fertig
 * wurde, ohne weitere Angaben: `unknown` kein Worktree, den das Fenster kennt;
 * `missing` sein Ordner fehlt; `prepared` er ist schon vorbereitet; `held` eine
 * Session oder ein Terminal hält ihn (`heldAtAll`); `busy` seine Vorbereitung
 * läuft schon; `cancelled` mit „Abbrechen“ beendet.
 */
export const PREPARE_AGAIN_REASONS = ['unknown', 'missing', 'prepared', 'held', 'busy', 'cancelled', 'denied'] as const

/**
 * Wie „Vorbereiten“ endet: fertig, ein Grund aus `PREPARE_AGAIN_REASONS`, die
 * Frage nach nicht zugelassenen Befehlen (`approval`, Q34, mit ihrer Herkunft),
 * gescheitertes Kopieren (`copy`, mit den Dateien, wenn Git die ignorierten
 * nannte) oder ein Befehl (`setup`, mit Exit-Code oder dem Grund, warum er kein
 * Ergebnis gab). Danach bleibt der Worktree „nicht vorbereitet“, nur `ok` nicht.
 */
export type PrepareAgainAnswer =
  | { ok: true }
  | { ok: false; reason: (typeof PREPARE_AGAIN_REASONS)[number] }
  | { ok: false; reason: 'approval'; commands: string[]; origins?: SetupOrigin[] | undefined }
  | { ok: false; reason: 'copy'; files?: string[] | undefined }
  | { ok: false; reason: 'setup'; command: string; exitCode?: number | undefined; stopped?: SetupRunReason | undefined }

/** Die Antwort von „Vorbereiten“ aus dem Ergebnis der Vorbereitung, wie sie auch beim Anlegen läuft. */
export function prepareAgainAnswer(result: PrepareResult): PrepareAgainAnswer {
  if (result.ok) return result
  if ('denied' in result) return { ok: false, reason: 'denied' }
  if (preparationCancelled(result)) return { ok: false, reason: 'cancelled' }
  if (result.step === 'copy')
    return 'files' in result ? { ok: false, reason: 'copy', files: result.files } : { ok: false, reason: 'copy' }
  if ('approval' in result) {
    const origins = result.origins ? { origins: result.origins } : {}
    return { ok: false, reason: 'approval', commands: result.approval, ...origins }
  }
  return 'exitCode' in result
    ? { ok: false, reason: 'setup', command: result.command, exitCode: result.exitCode }
    : { ok: false, reason: 'setup', command: result.command, stopped: result.reason }
}
