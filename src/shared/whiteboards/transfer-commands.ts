/**
 * Übertragen im Kachelmenü eines Boards (whiteboards/07, Spec Entscheidung 8; Clickdummy
 * „Nach … kopieren“, „Nach … verschieben“): in den jeweils anderen Speicherbereich, als eigener
 * Abschnitt des Menüs.
 */
import type { Group } from '../command-types'
import type { WhiteboardScope } from '../contract/whiteboard-library'

/** Was das Menü über die Übertragung weiß: der Bereich, in den sie führt. */
interface WhiteboardTransferMenuState {
  target: WhiteboardScope
}

export const whiteboardTransferCommands = {
  'whiteboard-tile-copy-to': {
    title: (m, s) => m.whiteboardTransfer.copyMenu(m.whiteboards.scope[s.target])
  },
  'whiteboard-tile-move-to': {
    title: (m, s) => m.whiteboardTransfer.moveMenu(m.whiteboards.scope[s.target])
  }
} as const satisfies Group<string, WhiteboardTransferMenuState>
