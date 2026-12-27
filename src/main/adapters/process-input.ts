/**
 * Die Eingabe (stdin) dieses Prozesses als Strom, auch im Hauptprozess von Electron unter Windows (Spec-Review P1-9).
 *
 * Dort ersetzt Electron `process.stdin` durch einen Strom, der sofort endet („Always returns EOF for stdin stream“,
 * `lib/common/init.ts`, https://github.com/electron/electron/blob/v45.7.0/lib/common/init.ts; gemeldet in
 * https://github.com/electron/electron/issues/21705). Ein MCP-Server, der mit seiner Eingabe endet, endete so vor der
 * ersten Anfrage. Der Griff 0 selbst bleibt die Pipe, die der Client übergab; diese Datei liest ihn direkt, wie Node
 * selbst es tut (`getStdin` in `lib/internal/bootstrap/switches/is_main_thread.js`): eine Pipe als `net.Socket`, eine
 * Datei oder Konsole als `fs.ReadStream`. Unter macOS und Linux bleibt es `process.stdin`.
 */
import { createReadStream, fstatSync } from 'node:fs'
import { Socket } from 'node:net'
import { Readable } from 'node:stream'
import type { PlatformId } from '../ports/host-platform'
import { platform } from './platform'

/** Wie die Eingabe gelesen wird: der Strom von Node, eine Pipe, eine Datei oder gar nicht (kein gültiger Griff). */
type InputKind = 'process' | 'pipe' | 'file' | 'none'

/** Was ein `fstat` über den Griff sagt; `undefined`, wenn der Griff nicht gilt. */
interface HandleFacts {
  isFIFO(): boolean
  isSocket(): boolean
}

/** Die Art der Eingabe für dieses System; `facts` fragt den Griff nur unter Windows. */
export function inputKind(system: PlatformId, facts: () => HandleFacts | undefined): InputKind {
  if (system !== 'win32') return 'process'
  const handle = facts()
  if (!handle) return 'none'
  return handle.isFIFO() || handle.isSocket() ? 'pipe' : 'file'
}

/** Ein Strom ohne Inhalt, der gleich endet: für einen Prozess ohne gültige Eingabe. */
function emptyInput(): Readable {
  return Readable.from([])
}

/** Öffnet den Griff `fd` nach seiner Art; scheitert das Öffnen als Pipe, liest es ihn wie eine Datei. */
export function openInput(kind: Exclude<InputKind, 'process'>, fd: number): Readable {
  if (kind === 'none') return emptyInput()
  if (kind === 'pipe') {
    try {
      return new Socket({ fd, readable: true, writable: false })
    } catch {
      // Node nimmt den Griff nicht als Pipe (`ERR_INVALID_FD_TYPE`): dann wie eine Datei lesen.
    }
  }
  return createReadStream('', { fd, autoClose: false })
}

function stdinFacts(): HandleFacts | undefined {
  try {
    return fstatSync(0)
  } catch {
    return undefined
  }
}

/** Die Eingabe dieses Prozesses, auf jedem System lesbar bis zu ihrem echten Ende. */
export function processInput(): Readable {
  const kind = inputKind(platform.id, stdinFacts)
  return kind === 'process' ? process.stdin : openInput(kind, 0)
}
