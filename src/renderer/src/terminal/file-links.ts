/**
 * Dateipfade im Terminal als Links (terminal/59): xterm.js fragt je Zeile
 * unter der Maus (`ILinkProvider`), die App sucht Kandidaten in der Zeile
 * samt ihrer umgebrochenen Teile und fragt den Hauptprozess einmal je Zeile,
 * welche davon Dateien der Umgebung sind. Beim Klick fragt sie noch einmal.
 */
import type { IBufferRange, ILink, ILinkProvider } from '@xterm/xterm'
import type { EntryPath } from '../../../shared/brands'
import { MAX_CHECKED_FILES } from '../../../shared/contract/explorer'
import { MAX_PATH } from '../../../shared/contract/values'
import { entriesOf, entryOfFileUri, type PathContext } from '../../../shared/terminal/file-paths'
import type { LineTarget } from '../preview/line-target'
import { pathCandidates, type PathCandidate } from './path-candidates'

/** Was ein Klick öffnet: der Eintrag und, für terminal/60, die Zeile darin. */
interface FileLink {
  entry: EntryPath
  target?: LineTarget | undefined
}

interface CellReader {
  getChars(): string
  getWidth(): number
}

interface LineReader {
  readonly isWrapped: boolean
  readonly length: number
  getCell(x: number): CellReader | undefined
}

/** Der Teil des Puffers von xterm.js, den die Links lesen; `y` zählt ab 0. */
export interface BufferReader {
  getLine(y: number): LineReader | undefined
}

/** Eine Zeile mit ihren umgebrochenen Teilen und je Zeichen (UTF-16) seine Zelle, ab 1 gezählt. */
interface JoinedLine {
  text: string
  cells: { x: number; y: number; width: number }[]
}

/** Die erste Zeile (ab 0), die zur Zeile `row` gehört: Davor steht keine, die umbricht. */
function firstRowOf(buffer: BufferReader, row: number): number {
  let first = row
  while (first > 0 && buffer.getLine(first)?.isWrapped) first--
  return first
}

/** Hängt die Zeichen der Pufferzeile `row` an. Breite Zeichen belegen zwei Zellen, aber ein Zeichen im Text. */
function appendRow(joined: JoinedLine, line: LineReader, row: number): void {
  for (let x = 0; x < line.length; x++) {
    const cell = line.getCell(x)
    const width = cell?.getWidth() ?? 1
    // Die zweite Hälfte eines breiten Zeichens.
    if (width === 0) continue
    const chars = cell?.getChars() || ' '
    joined.text += chars
    for (let unit = 0; unit < chars.length; unit++) joined.cells.push({ x: x + 1, y: row + 1, width })
  }
}

/**
 * Die Zeile `y` (ab 1, wie in `provideLinks`) mit allem, was xterm.js wegen
 * der Breite davor und danach umgebrochen hat (`isWrapped`).
 */
export function joinedLine(buffer: BufferReader, y: number): JoinedLine {
  const first = firstRowOf(buffer, y - 1)
  const joined: JoinedLine = { text: '', cells: [] }
  for (let row = first, line = buffer.getLine(row); line; line = buffer.getLine(++row)) {
    if (row > first && !line.isWrapped) break
    appendRow(joined, line, row)
  }
  return joined
}

/** Wo der Kandidat (oder ein anderer Treffer im Text, `internal-links.ts`) im Puffer steht; das Ende gehört dazu. */
export function rangeOf(
  line: JoinedLine,
  { start, end }: Pick<PathCandidate, 'start' | 'end'>
): IBufferRange | undefined {
  const first = line.cells[start]
  const last = line.cells[end - 1]
  if (!first || !last) return undefined
  return { start: { x: first.x, y: first.y }, end: { x: last.x + last.width - 1, y: last.y } }
}

/** Was die Links von außen brauchen. */
export interface FileLinkSetup {
  buffer(): BufferReader
  /** Wogegen Pfade gelten. `undefined`: keine Links, etwa in der Kachel oder ohne Umgebung. */
  context(): PathContext | undefined
  /** Je Eintrag der Eintrag der Datei, wie er auf der Platte steht, sonst `null` (`explorer.existingFiles`). */
  existing(entries: EntryPath[]): Promise<(EntryPath | null)[]>
  open(entry: EntryPath, target?: LineTarget): unknown
}

/**
 * Wogegen Dateipfade im Terminal einer Session gelten (infrastructure/27, aus `use-session-links.ts`):
 * nur im Vollbild und mit Ordner der Umgebung, dann relativ zu ihm und zum Arbeitsordner.
 */
export function fileLinkContext(state: {
  fullscreen: boolean
  root: string | undefined
  cwd: string | undefined
  platform: PathContext['platform']
}): PathContext | undefined {
  if (!state.fullscreen || !state.root) return undefined
  return { root: state.root, cwd: state.cwd, platform: state.platform }
}

/**
 * Öffnet die Datei, wenn sie jetzt noch da ist und die Links noch gelten,
 * unter dem Eintrag, wie er auf der Platte steht; sonst geschieht nichts.
 */
async function openIfFile(setup: FileLinkSetup, link: FileLink): Promise<void> {
  if (!setup.context()) return
  const [entry] = await setup.existing([link.entry]).catch(() => [null])
  if (entry && setup.context()) setup.open(entry, link.target)
}

/** Eine Adresse `file://` aus einem Link des Programms (OSC 8): nach derselben Regel, sonst nichts. */
export async function openFileUri(setup: FileLinkSetup, uri: string): Promise<void> {
  const context = setup.context()
  const entry = context && entryOfFileUri(uri, context)
  if (entry) await openIfFile(setup, { entry })
}

interface Found {
  candidate: PathCandidate
  range: IBufferRange
  entries: EntryPath[]
}

/** Die Kandidaten, die die Zeile `y` berühren und in der Umgebung liegen können. */
function foundAt(line: JoinedLine, y: number, context: PathContext): Found[] {
  return pathCandidates(line.text).flatMap((candidate) => {
    const range = rangeOf(line, candidate)
    if (!range || range.start.y > y || range.end.y < y) return []
    const entries = entriesOf(candidate.path, context).filter((entry) => entry.length <= MAX_PATH)
    return entries.length ? [{ candidate, range, entries }] : []
  })
}

async function linksAt(setup: FileLinkSetup, y: number): Promise<ILink[] | undefined> {
  const context = setup.context()
  if (!context) return undefined
  const line = joinedLine(setup.buffer(), y)
  const found = foundAt(line, y, context)
  const asked = [...new Set(found.flatMap(({ entries }) => entries))].slice(0, MAX_CHECKED_FILES)
  if (!asked.length) return undefined
  const answers = await setup.existing(asked)
  const files = new Set(asked.filter((_, index) => answers[index]))
  const links = found.flatMap(({ candidate, range, entries }): ILink[] => {
    const entry = entries.find((each) => files.has(each))
    if (!entry) return []
    const link: FileLink = { entry, target: candidate.target }
    return [
      {
        range,
        text: line.text.slice(candidate.start, candidate.end),
        decorations: { underline: true, pointerCursor: true },
        activate: () => void openIfFile(setup, link)
      }
    ]
  })
  return links.length ? links : undefined
}

/** Der Link-Anbieter für `terminal.registerLinkProvider`: eine Anfrage je Zeile unter der Maus. */
export function fileLinkProvider(setup: FileLinkSetup): ILinkProvider {
  return {
    provideLinks(y, callback) {
      linksAt(setup, y).then(callback, () => callback(undefined))
    }
  }
}
