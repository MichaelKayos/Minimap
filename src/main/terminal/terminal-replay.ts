/**
 * Der Puffer einer Shell für das Neuladen ihres Fensters (terminal/48, Plan
 * Shell, Entscheidung 3): die letzte Ausgabe, roh, wie sie aus der PTY kam.
 * Lädt das Fenster neu, schreibt die neue Seite ihn in ein frisches xterm.js;
 * dessen `scrollback` (1000 Zeilen, Standard) macht daraus den letzten
 * Bildschirm plus 1000 Zeilen.
 *
 * Roh statt serialisiert: Ein Serialisieren bräuchte xterm.js ohne Oberfläche
 * im Hauptprozess (`@xterm/headless` und den Zusatz `serialize`, wie VS Code),
 * zwei Abhängigkeiten mehr und je Shell ein zweites Terminal, das jede Ausgabe
 * mitliest. Die Research (Abschnitt 6) empfiehlt den Ringpuffer. Die Grenze:
 * Fällt vorn ab, was eine Betriebsart einschaltete (etwa den zweiten
 * Bildschirm eines Vollbild-Programms), fehlt sie beim Wiederherstellen; der
 * Titel (OSC 0 und 2) bleibt, er steht vorn noch einmal. Abfragen an das
 * Terminal (DA, DSR, Farben) fallen weg: Das frische xterm.js beantwortete sie
 * sonst in die Shell (`escape-sequences.ts`).
 */
import { terminalStreamBoundary } from '../../shared/terminal/stream-boundary'
import { trackShellTitle, withoutQueries } from './escape-sequences'

export const TERMINAL_REPLAY = {
  /** Rund 1 MiB: Ein Zeichen in JavaScript sind 2 Byte (UTF-16). */
  maxChars: 512 * 1024,
  /** Zeilen über den letzten Bildschirm hinaus; so viele hält auch xterm.js (`scrollback`). */
  scrollbackLines: 1000
} as const

/** Kleine Stücke werden zusammengelegt, damit das Abschneiden vorn nicht an Tausenden von Einzelzeichen hängt. */
const JOIN_BELOW_CHARS = 4096

export interface TerminalReplay {
  push(data: string): void
  /** Die Zahl der Zeilen des Bildschirms: Der Puffer hält sie zusätzlich zu `scrollbackLines`. */
  resize(rows: number): void
  /** Was die neue Seite schreibt: der letzte Titel, dann die Ausgabe ab einer sicheren Grenze, ohne Terminalabfragen. */
  text(): string
  /** Der letzte Titel (OSC 0 und 2), roh; für die neue Seite, bevor ihr Puffer ankommt (Entscheidung 19). */
  title(): string | undefined
}

const countLines = (text: string): number => {
  let count = 0
  for (let at = text.indexOf('\n'); at !== -1; at = text.indexOf('\n', at + 1)) count++
  return count
}

export function terminalReplay(rows: number, limits: { maxChars: number; scrollbackLines: number } = TERMINAL_REPLAY) {
  const chunks: string[] = []
  const lineCounts: number[] = []
  let chars = 0
  let lines = 0
  let screenRows = rows
  const titles = trackShellTitle()
  const front = terminalStreamBoundary()

  const maxLines = (): number => limits.scrollbackLines + screenRows

  /** Nimmt mindestens `count` Zeichen des ersten Stücks weg, bis zur nächsten sicheren Grenze. */
  function dropFront(count: number): void {
    const first = chunks[0]!
    for (let at = 0; at < count; at++) front.read(first.charCodeAt(at))
    while (count < first.length && !front.atBoundary()) front.read(first.charCodeAt(count++))
    const gone = first.slice(0, count)
    chars -= gone.length
    const goneLines = countLines(gone)
    lines -= goneLines
    if (count >= first.length) {
      chunks.shift()
      lineCounts.shift()
    } else {
      chunks[0] = first.slice(count)
      lineCounts[0]! -= goneLines
    }
  }

  function trimFirstChunk(): void {
    const first = chunks[0]!
    let cut = Math.max(0, chars - limits.maxChars)
    for (let skip = lines - maxLines(), at = 0; skip > 0; skip--) {
      at = first.indexOf('\n', at) + 1
      cut = Math.max(cut, at)
    }
    // Ohne Zeilenende danach (eine sehr lange Zeile) mitten in der Zeile.
    const lineEnd = first[cut - 1] === '\n' ? cut - 1 : first.indexOf('\n', cut)
    dropFront(lineEnd === -1 ? cut : lineEnd + 1)
  }

  /** Hält Zeichen- und Zeilengrenzen ein, möglichst ab einem Zeilenanfang. */
  function trim(): void {
    while (chunks.length > 1 && (chars - chunks[0]!.length >= limits.maxChars || lines - lineCounts[0]! >= maxLines()))
      dropFront(chunks[0]!.length)
    if (chars > limits.maxChars || lines > maxLines()) trimFirstChunk()
    // Nach einer ganz verdrängten Teilfolge kann die Fortsetzung erst im nächsten Stück eintreffen.
    while (chunks.length && !front.atBoundary()) dropFront(0)
  }

  return {
    push(data: string): void {
      if (!data) return
      titles.push(data)
      const last = chunks.length - 1
      if (last >= 0 && chunks[last]!.length < JOIN_BELOW_CHARS) {
        chunks[last] += data
        lineCounts[last]! += countLines(data)
      } else {
        chunks.push(data)
        lineCounts.push(countLines(data))
      }
      chars += data.length
      lines += countLines(data)
      trim()
    },
    resize(next: number): void {
      screenRows = next
      trim()
    },
    text(): string {
      const title = titles.latest()
      const named = title === undefined ? '' : `\x1b]0;${title}\x07`
      return named + withoutQueries(chunks.join(''))
    },
    title: titles.latest
  } satisfies TerminalReplay
}
