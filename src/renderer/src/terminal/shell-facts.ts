/**
 * Was Kachel, Kopfzeile und Ansage über eine Shell sagen (terminal/42, Plan
 * `.scratch/terminal/specs/shell.md`, Entscheidung 8). Reine Logik ohne Vue; die
 * Texte kommen aus dem Katalog (`environment.shell`). Den Titel wählt `shell-title.ts`.
 */

import { exitCodeOfPty, type PtyExit } from '../../../shared/terminal'
import { failedToStart } from '../../../shared/terminal-notice'
import { m } from '../composables/use-i18n'

/**
 * Wie eine Shell endete, wenn ihre Kachel bleibt (terminal/43): `code` und
 * `signal` nur, wenn sie selbst endete; `stopped`: von Minimap beendet;
 * `lost`: Verbindung verloren; `restart-blocked`: dazu muss der Nutzer den
 * Helfer neu verbinden; `start-failed`: Start gescheitert.
 */
export type ShellEnd =
  | { kind: 'code'; code: number }
  | { kind: 'signal'; signal: number }
  | { kind: 'stopped' }
  | { kind: 'lost' }
  | { kind: 'restart-blocked' }
  | { kind: 'start-failed' }

/** Was eine Shell zeigt: ihr Startordner, ob sie noch läuft und wie sie endete. */
interface ShellFacts {
  agent?: string
  state: 'open' | 'ended'
  folder?: string | undefined
  end?: ShellEnd | undefined
}

interface ShellTexts {
  agentOpen?: string
  open: string
  ended: string
  endedCode: (code: number) => string
  endedSignal: (signal: number) => string
  stopped: string
  lost: string
  startFailed: string
}

/** Der letzte Teil eines Pfads, unter Windows wie unter Unix; leer ohne Pfad. */
export function folderName(folder: string | undefined): string {
  return folder?.split(/[\\/]/).filter(Boolean).at(-1) ?? ''
}

/**
 * Das Ende, das der Port meldet, als Zustand der Kachel (Entscheidung 8);
 * `undefined` bei Code 0, gezählt wie im Hauptprozess: Kachel und Feld
 * verschwinden (Entscheidung 10). Beendete die App sie, zählt das vor dem
 * Signal, das sie dazu schickte.
 */
export function shellEndOf(exit: PtyExit): ShellEnd | undefined {
  if (exit.kind === 'host-lost') return { kind: exit.restartBlocked ? 'restart-blocked' : 'lost' }
  if (exit.kind !== 'exited') return { kind: 'start-failed' }
  if (exit.killed) return { kind: 'stopped' }
  if (failedToStart(exit)) return { kind: 'start-failed' }
  if (exitCodeOfPty(exit) === 0) return undefined
  return exit.signal ? { kind: 'signal', signal: exit.signal } : { kind: 'code', code: exit.code }
}

/** Ein verlorener Helfer braucht die ausdrückliche Wiederverbindung (terminal/39). */
export function shellReopenLabel(shell: ShellFacts): string {
  const words = m().environment
  return shell.end?.kind === 'restart-blocked' ? words.terminal.reconnect : words.shellClose.reopen
}

/** Der Zustand als Wort, nie als Farbe allein (Entscheidung 8). */
export function shellStateWord(shell: ShellFacts, texts: ShellTexts): string {
  if (shell.state === 'open') return shell.agent && texts.agentOpen ? texts.agentOpen : texts.open
  switch (shell.end?.kind) {
    case 'code':
      return texts.endedCode(shell.end.code)
    case 'signal':
      return texts.endedSignal(shell.end.signal)
    case 'stopped':
      return texts.stopped
    case 'lost':
    case 'restart-blocked':
      return texts.lost
    case 'start-failed':
      return texts.startFailed
    case undefined:
      return texts.ended
  }
}

/**
 * Was vor den Nummern der Shells einer Seite steht (terminal/48): Die erste
 * Seite des Fensters zählt ab „1“. Eine neu geladene Seite setzt ihren
 * Startzeitpunkt davor; so kommt keine Nummer zweimal, solange das Fenster
 * lebt, auch nicht die einer Shell, die vor dem Neuladen schon geschlossen war.
 * `navigation`: `performance.getEntriesByType('navigation')`; ohne Eintrag gilt die Seite als erste.
 */
export function shellIdPrefix(navigation: readonly object[], timeOrigin: number): string {
  const [entry] = navigation
  const type = entry && 'type' in entry ? entry.type : 'navigate'
  return type === 'navigate' ? '' : `${Math.round(timeOrigin).toString(36)}-`
}
