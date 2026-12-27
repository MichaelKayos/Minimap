/** Port `ClipboardHost` mit der Zwischenablage von Electron (architecture/47). */
import { clipboard, ClipboardItem } from 'electron'
import type { ClipboardHost } from '../../ports/host-clipboard'
import type { Logger } from '../../ports/logger'
import { readPaste } from './clipboard-paste'

export function electronClipboard(log: Pick<Logger, 'error'>): ClipboardHost {
  return {
    readText: () => clipboard.readText(),
    writeImage: (png) =>
      clipboard.write([new ClipboardItem({ 'image/png': new Blob([Uint8Array.from(png)], { type: 'image/png' }) })]),
    writeText: (text) => clipboard.writeText(text),
    readPaste: () => readPaste(clipboard, log)
  }
}
