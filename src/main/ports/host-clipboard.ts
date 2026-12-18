/**
 * Port „Zwischenablage“ des Systems (architecture/47). Was beim Einfügen ins
 * Terminal ankommt, entscheidet `adapters/electron/clipboard-paste.ts`.
 * Umgesetzt in `adapters/electron/clipboard.ts`.
 */
import type { ClipboardPaste } from '../../shared/contract/clipboard'

export interface ClipboardHost {
  /** Asynchron wie Electrons `clipboard` seit Version 45. */
  readText(): Promise<string>
  writeText(text: string): Promise<void>
  writeImage(png: Uint8Array): Promise<void>
  /** Text, ein Bild oder kopierte Dateien; scheitert nie. */
  readPaste(): Promise<ClipboardPaste>
}
