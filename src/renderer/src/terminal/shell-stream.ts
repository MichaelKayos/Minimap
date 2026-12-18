import type { ShellOpened } from '../../../shared/terminal'

/**
 * Wann die Antworten des Terminals an die Shell gehen (terminal/48). Öffnet das Terminal eine
 * Shell, die schon lief (nach dem Neuladen oder einem neuen Einhängen), schreibt ihr Puffer in
 * ein frisches Terminal. Was darin eine Anfrage an das Terminal war (etwa nach Farben oder der
 * Lage der Schreibmarke), beantwortete xterm.js noch einmal, und die Antwort käme als Eingabe in
 * die Shell. Darum gehen während der markierten Wiedergabe keine Antworten an die Shell
 * (`replay`), und bei einer gehaltenen Shell beginnen sie erst mit dem Live-Abschnitt (`waiting`).
 * xterm verarbeitet die Schreib-Rückrufe in Reihenfolge vor dem jeweils nächsten Stück.
 */
export type ShellStream = 'waiting' | 'replay' | 'live'

/** Vor dem Start: Eine gehaltene oder schon verbundene Shell wartet auf ihren Live-Abschnitt. */
export function streamAtStart(entry: { fromReload?: true; connected?: boolean } | undefined): ShellStream {
  return entry?.fromReload || entry?.connected ? 'waiting' : 'live'
}

/** Ein Stück Ausgabe kommt an; eine leere Wiedergabe beendet sie sofort. */
export function streamOnChunk(stream: ShellStream, phase: 'replay' | 'live', hasData: boolean): ShellStream {
  if (phase === 'replay') return hasData ? 'replay' : 'live'
  return stream === 'waiting' ? 'live' : stream
}

/** Ein Stück ist gezeichnet: Mit dem Rückruf einer Wiedergabe endet sie. */
export function streamAfterDrawn(stream: ShellStream, phase: 'replay' | 'live'): ShellStream {
  return phase === 'replay' ? 'live' : stream
}

/** Nach der Antwort auf `shell.open`: Eine neue Shell wartet auf nichts. */
export function streamAfterOpen(stream: ShellStream, retained: boolean): ShellStream {
  return !retained && stream === 'waiting' ? 'live' : stream
}

/**
 * Was `shell.open` außer Größe und Verbindung bekommt: den Ordner („Terminal hier öffnen“,
 * terminal/46), den Worktree (worktree-management/22; den Ordner prüft der Hauptprozess gegen die
 * Worktrees der Umgebung) und bei einer gehaltenen Shell `retained`.
 */
export function openOptions(entry: { startIn?: string; worktree?: string; fromReload?: true } | undefined): {
  folder?: string
  worktree?: string
  retained?: true
} {
  return {
    ...(entry?.startIn ? { folder: entry.startIn } : {}),
    ...(entry?.worktree ? { worktree: entry.worktree } : {}),
    ...(entry?.fromReload && { retained: entry.fromReload })
  }
}

/**
 * Die gehaltene Shell gibt es nicht mehr: Der Hauptprozess bricht `shell.open` mit `retained` ab
 * (`cancelled`); die Kachel zeigt dann den Verbindungsverlust (terminal/48).
 */
export function keptShellLost(options: { retained?: true }, result: ShellOpened): boolean {
  return !!options.retained && !result.ok && result.reason === 'cancelled'
}
