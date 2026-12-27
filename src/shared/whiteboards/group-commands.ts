/**
 * Die Menüs des Gruppenbaums der Whiteboards im Register der Erweiterung `canvas` (whiteboards/04): an
 * einer Gruppe in der Seitenleiste „Neue Untergruppe“ und „Gruppe bearbeiten“ (Auflösen steht im
 * Dialog, wie im Clickdummy), an einer Kachel „Gruppe …“, dazu Anheften oder Loslösen und „Nach
 * vorne“/„Nach hinten“ im eigenen Abschnitt (whiteboards/05). Weitere Einträge ergänzen
 * whiteboards/10 (Kachelmenü) und whiteboard-canvas/02 (Neues Whiteboard in der Gruppe).
 */
import type { Group } from '../command-types'

export const whiteboardGroupCommands = {
  'whiteboard-group-subgroup': { title: (m) => m.whiteboards.grouping.newSubgroupMenu },
  'whiteboard-group-edit': { title: (m) => m.whiteboards.grouping.editMenu }
} as const satisfies Group<string, void>

/** Was das Kachelmenü über die Kachel weiß: angeheftet, und ob sie im Abschnitt vor- oder zurückrücken kann. */
interface WhiteboardTileMenuState {
  pinned: boolean
  forward: boolean
  backward: boolean
}

export const whiteboardTileCommands = {
  'whiteboard-tile-pin': {
    title: (m, s) => (s.pinned ? m.whiteboards.priority.unpin : m.whiteboards.priority.pin)
  },
  'whiteboard-tile-group': { title: (m) => m.whiteboards.grouping.assignMenu },
  'whiteboard-tile-forward': {
    title: (m) => m.whiteboards.priority.forward,
    enabled: (s) => s.forward,
    section: 'order'
  },
  'whiteboard-tile-backward': {
    title: (m) => m.whiteboards.priority.backward,
    enabled: (s) => s.backward,
    section: 'order'
  }
} as const satisfies Group<string, WhiteboardTileMenuState>
