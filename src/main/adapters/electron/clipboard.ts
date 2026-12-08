/** Port `ClipboardHost` mit der Zwischenablage von Electron (technik/84). */
import { clipboard } from 'electron'
import type { ClipboardHost } from '../../ports/host-clipboard'
import type { Logger } from '../../ports/logger'
import { readPaste } from './clipboard-paste'

export function electronClipboard(log: Pick<Logger, 'error'>): ClipboardHost {
  return {
    readText: () => clipboard.readText(),
    writeText: (text) => clipboard.writeText(text),
    readPaste: () => readPaste(clipboard, log)
  }
}
