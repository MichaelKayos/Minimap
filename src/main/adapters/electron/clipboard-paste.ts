/**
 * Was in der Zwischenablage liegt, für Strg+V im Terminal (Befund T14).
 *
 * Unter Windows gemessen (Electron 45, `clipboard.read()`): Ein Bild aus dem
 * Snipping Tool trägt `image/png`, eines aus dem Browser zusätzlich `text/html`.
 * Aus dem Explorer kopierte Dateien tragen `text/uri-list` mit `file:`-Adressen
 * und keinen Text. Das frühere `availableFormats()` gibt es nicht mehr.
 */
import { fileURLToPath } from 'node:url'
import { decidePaste, type ClipboardPaste } from '../../../shared/contract/clipboard'
import type { Logger } from '../../ports/logger'

/** Der Teil von Electrons `clipboard`, der hier gebraucht wird. */
export interface PasteBoard {
  readText(): Promise<string>
  read(): Promise<{ types: readonly string[]; getType(type: string): Promise<unknown> }[]>
}

/** Liest die rohen Fakten; was eingefügt wird, entscheidet `decidePaste`. */
export async function readPaste(board: PasteBoard, log: Pick<Logger, 'error'>): Promise<ClipboardPaste> {
  try {
    const text = await board.readText()
    // Mit Text braucht es die weiteren Einträge nicht.
    const items = text ? [] : await board.read()
    const uriLists: string[] = []
    for (const item of items) {
      if (!item.types.includes('text/uri-list')) continue
      const list = await item.getType('text/uri-list')
      if (list instanceof Blob) uriLists.push(await list.text())
    }
    const hasImage = items.some((item) => item.types.some((type) => type.startsWith('image/')))
    return decidePaste({ text, hasImage, uriLists }, filePath)
  } catch (error) {
    log.error('Zwischenablage lesen', error)
    return { kind: 'nothing' }
  }
}

function filePath(url: string): string | undefined {
  try {
    return fileURLToPath(url)
  } catch {
    return undefined
  }
}
