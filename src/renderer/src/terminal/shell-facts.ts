/**
 * Was Kachel, Kopfzeile und Ansage über eine Shell sagen (terminal/42, Plan
 * `.scratch/terminal/specs/shell.md`, Entscheidungen 8 und 11). Reine Logik ohne
 * Vue; die Texte kommen aus dem Katalog (`environment.shell`).
 */

/** Was eine Shell zeigt: ihr Startordner und ob sie noch läuft. */
interface ShellFacts {
  state: 'open' | 'ended'
  folder?: string | undefined
}

interface ShellTexts {
  title(folder: string): string
  open: string
  ended: string
}

/** Der letzte Teil eines Pfads, unter Windows wie unter Unix; leer ohne Pfad. */
export function folderName(folder: string | undefined): string {
  return folder?.split(/[\\/]/).filter(Boolean).at(-1) ?? ''
}

/** Bis die Shell einen Titel setzt (terminal/47): „Terminal“ und der Name des Startordners. */
export function shellTitle(shell: ShellFacts, texts: ShellTexts): string {
  return texts.title(folderName(shell.folder))
}

/** Der Zustand als Wort, nie als Farbe allein (Entscheidung 8). */
export function shellStateWord(shell: ShellFacts, texts: ShellTexts): string {
  return shell.state === 'open' ? texts.open : texts.ended
}
