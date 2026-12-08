/**
 * Was in der Zwischenablage liegt, für Strg+V im Terminal (Befund T14).
 *
 * Unter Windows gemessen (Electron 45, `clipboard.read()`): Ein Bild aus dem
 * Snipping Tool trägt `image/png`, eines aus dem Browser zusätzlich `text/html`.
 * Aus dem Explorer kopierte Dateien tragen `text/uri-list` mit `file:`-Adressen
 * und keinen Text. Das frühere `availableFormats()` gibt es nicht mehr.
 */
import { fileURLToPath } from 'node:url'
import type { ClipboardPaste } from '../../../shared/contract/clipboard'
import type { Logger } from '../../ports/logger'

/** Der Teil von Electrons `clipboard`, der hier gebraucht wird. */
export interface PasteBoard {
  readText(): Promise<string>
  read(): Promise<{ types: readonly string[]; getType(type: string): Promise<unknown> }[]>
}

export async function readPaste(board: PasteBoard, log: Pick<Logger, 'error'>): Promise<ClipboardPaste> {
  try {
    const text = await board.readText()
    if (text) return { kind: 'text', text }
    const items = await board.read()
    if (items.some((item) => item.types.some((type) => type.startsWith('image/')))) return { kind: 'image' }
    const paths: string[] = []
    for (const item of items) {
      if (!item.types.includes('text/uri-list')) continue
      const list = await item.getType('text/uri-list')
      if (list instanceof Blob) paths.push(...filePaths(await list.text()))
    }
    return paths.length ? { kind: 'files', paths } : { kind: 'nothing' }
  } catch (error) {
    log.error('Zwischenablage lesen', error)
    return { kind: 'nothing' }
  }
}

/** Nur `file:`-Adressen, je Zeile eine; `#` leitet nach RFC 2483 Kommentare ein. */
function filePaths(list: string): string[] {
  return list
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith('file:'))
    .flatMap((line) => {
      try {
        return [fileURLToPath(line)]
      } catch {
        return []
      }
    })
}
