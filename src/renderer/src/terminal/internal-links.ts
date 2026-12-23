/**
 * Verweise in die App als sichtbarer Text im Terminal (agent-driven-interactions/34): Gibt das Programm einen
 * Verweis auf eine Interaktion nicht als Link (OSC 8) aus, sondern als Text (`minimap://interaction/<id>`), wird
 * er trotzdem anklickbar. Ein Klick tut dasselbe wie der Link des Programms; ob das Ziel zur Session gehört,
 * prüft, wer öffnet. Nie Browser, nie Datei, nie eine Eingabe ins Terminal.
 */
import type { ILink, ILinkProvider } from '@xterm/xterm'
import { interactionLinksIn } from '../../../shared/interactions/terminal-link'
import { joinedLine, rangeOf, type BufferReader } from './file-links'

interface InternalLinkSetup {
  buffer(): BufferReader
  /** Ob Verweise jetzt gelten: nur im Vollbild und solange eine Erweiterung sie öffnet. */
  enabled(): boolean
  open(uri: string): void
}

/** Die Verweise, die die Zeile `y` (ab 1) berühren, auch über einen Umbruch hinweg. */
export function internalLinksAt(setup: InternalLinkSetup, y: number): ILink[] {
  if (!setup.enabled()) return []
  const line = joinedLine(setup.buffer(), y)
  return interactionLinksIn(line.text).flatMap((found): ILink[] => {
    const range = rangeOf(line, found)
    if (!range || range.start.y > y || range.end.y < y) return []
    return [
      {
        range,
        text: found.uri,
        decorations: { underline: true, pointerCursor: true },
        activate: () => setup.open(found.uri)
      }
    ]
  })
}

/** Der Link-Anbieter für `terminal.registerLinkProvider`. */
export function internalLinkProvider(setup: InternalLinkSetup): ILinkProvider {
  return {
    provideLinks(y, callback) {
      const links = internalLinksAt(setup, y)
      callback(links.length ? links : undefined)
    }
  }
}
