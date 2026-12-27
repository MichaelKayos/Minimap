/**
 * Ein Ausschnitt der Zeilen einer Textdatei, ohne sie ganz zu laden (ollama-integration/05, G14): `read_file` mit
 * `offset` und `limit` auch in großen Dateien. Liest in Stücken vom Anfang, prüft jedes Stück auf Text (UTF-8, kein
 * Nullbyte) und hört nach der ersten Zeile hinter dem Ausschnitt auf. Der Pfad ist schon aufgelöst (`resolve.ts`).
 */
import { constants } from 'node:fs'
import type { FileHandle } from 'node:fs/promises'
import { OWN_TOOL_LIMITS } from '../../../shared/local-agent/tools'
import type { ReadLinesResult } from '../../ports/environment-files'
import { openNoFollow } from './no-follow'

/** Ohne `maxBytes`: so groß darf eine Datei für einen Ausschnitt sein. */
export const LINES_BYTES = 256 * 1024 * 1024
/** Bis zu dieser Größe liest es bis zum Ende und nennt die Zahl aller Zeilen: Das kostet wenig. */
const COUNT_BYTES = 1_000_000
/**
 * Längere Zeilen kommen gekürzt; so wächst der Speicher nicht mit einer Datei ohne Zeilenende. Ein Zeichen über der
 * Grenze von `read_file`, dem einzigen Leser: So sieht das Werkzeug noch, dass es kürzen und `…` setzen muss.
 */
const LINE_CHARS = OWN_TOOL_LIMITS.lineLength + 1
const CHUNK_BYTES = 64 * 1024

const codeOf = (error: unknown): string | undefined => (error as NodeJS.ErrnoException | undefined)?.code

/** Sammelt die Zeilen des Ausschnitts aus dem Text, Stück für Stück. */
class LineCollector {
  lines: string[] = []
  /** Die Zahl der fertigen Zeilen bisher. */
  seen = 0
  private current = ''
  private pending = false

  private readonly from: number
  private readonly to: number

  constructor(from: number, to: number) {
    this.from = from
    this.to = to
  }

  /** Ob die Zeile mit der Nummer `seen + 1` im Ausschnitt liegt. */
  private get wanted(): boolean {
    return this.seen + 1 >= this.from && this.seen + 1 <= this.to
  }

  add(text: string): void {
    if (!text) return
    const parts = text.split('\n')
    for (let index = 0; index < parts.length; index++) {
      const part = parts[index]!
      this.pending = true
      if (this.wanted && this.current.length < LINE_CHARS)
        this.current += part.slice(0, LINE_CHARS - this.current.length)
      if (index < parts.length - 1) this.end()
    }
    if (text.endsWith('\n')) this.pending = false
  }

  /** Eine Zeile ist fertig: ohne `\r` am Ende in den Ausschnitt, wenn sie hineingehört. */
  end(): void {
    if (this.wanted) this.lines.push(this.current.endsWith('\r') ? this.current.slice(0, -1) : this.current)
    this.current = ''
    this.pending = false
    this.seen++
  }

  /** Das Ende der Datei: Eine Zeile ohne Zeilenende zählt mit. */
  finish(): void {
    if (this.pending || this.current) this.end()
  }
}

/** Liest Stücke, bis der Ausschnitt und eine Zeile danach da sind (oder bis zum Ende, wenn `whole`). */
async function collect(file: FileHandle, collector: LineCollector, to: number, whole: boolean) {
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
  const buffer = new Uint8Array(CHUNK_BYTES)
  let position = 0
  for (;;) {
    const { bytesRead } = await file.read(buffer, 0, buffer.length, position)
    if (!bytesRead) break
    position += bytesRead
    const chunk = buffer.subarray(0, bytesRead)
    if (chunk.includes(0)) return 'not-text'
    collector.add(decoder.decode(chunk, { stream: true }))
    if (!whole && collector.seen > to) return 'stopped'
  }
  collector.add(decoder.decode())
  collector.finish()
  return 'end'
}

/** Die Zeilen `from` bis `from + count - 1` an einem aufgelösten Ziel. */
export async function readLinesAt(
  target: string,
  range: { from: number; count: number },
  maxBytes: number
): Promise<ReadLinesResult> {
  const flags = constants.O_RDONLY | (constants.O_NONBLOCK ?? 0)
  const to = range.from + range.count - 1
  let file: FileHandle | undefined
  try {
    file = await openNoFollow(target, flags)
    const stats = await file.stat()
    if (!stats.isFile()) return { reason: 'not-a-file' }
    if (stats.size > maxBytes) return { reason: 'too-large' }
    const collector = new LineCollector(range.from, to)
    const ended = await collect(file, collector, to, stats.size <= COUNT_BYTES)
    if (ended === 'not-text') return { reason: 'not-text' }
    const total = ended === 'end' ? collector.seen : undefined
    return { lines: collector.lines, more: collector.seen > to, ...(total !== undefined && { total }) }
  } catch (error) {
    // Ein Stück, das kein UTF-8 ist, wirft im Decoder.
    if (error instanceof TypeError) return { reason: 'not-text' }
    const code = codeOf(error)
    if (code === 'EISDIR') return { reason: 'not-a-file' }
    return { reason: code === 'ENOENT' ? 'missing' : 'failed' }
  } finally {
    await file?.close().catch(() => undefined)
  }
}
