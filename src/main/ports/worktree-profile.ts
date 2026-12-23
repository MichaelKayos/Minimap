import type { WorktreeOwner } from '../../shared/git/worktrees'
/** Was zu einem Worktree gemerkt ist; jede Angabe kann fehlen. */
export interface Remembered {
  owner?: WorktreeOwner | undefined
  automaticBranch?: string | undefined
  /** Wovon der Branch abzweigte; ohne Angabe gilt der Branch des Hauptordners. */
  base?: string | undefined
  /** Der Branch, der in diesem Worktree schon einmal Commits voraus hatte. */
  commitsOn?: string | undefined
  /** Wann Minimap ihn zuerst sah (ms seit 1970): Der Reiter „Worktrees“ ordnet danach (worktree-management/09). */
  seen?: number | undefined
  /** Der erste Port seines Blocks von 10, vergeben beim ersten Start darin. */
  portBase?: number | undefined
  /**
   * Aufgeräumt oder als verwaister Eintrag entfernt (worktree-management/11):
   * Seine Sessions gehören weiter zur Umgebung, unter „n beendet“ mit dem Ort
   * „Worktree entfernt“. Bleibt, auch wenn Git ihn nicht mehr nennt.
   */
  removed?: true | undefined
  /**
   * Nicht vorbereitet (worktree-management/19, gelesen von Ticket 20): Die
   * Vorbereitung beim Start lief nicht bis zum Ende, abgebrochen, gescheitert
   * oder ohne Zustimmung (Q34, auch „Ohne Vorbereitung starten“). Fehlt die
   * Angabe, lief sie oder gab es keine (so auch Einträge aus älteren Läufen); ein
   * neuer Worktree (`remember`) beginnt mit `false`, bis seine erste Vorbereitung
   * gelingt: Endet Minimap mittendrin, bleibt er „nicht vorbereitet“.
   */
  prepared?: false | undefined
}

export interface WorktreeProfile {
  load(): Record<string, Record<string, Remembered>> | undefined
  save(root: string, value: Record<string, Remembered>): boolean
  commands(root: string): string[] | undefined | 'unavailable'
  approve(root: string, commands: readonly string[] | undefined): boolean
}
