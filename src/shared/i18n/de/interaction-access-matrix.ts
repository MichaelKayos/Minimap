/**
 * Rechtevorschläge pro Rolle (agent-driven-interactions/57): die Matrix aus Rollen und Ressourcen, die Stufen je Zelle,
 * die Sortierung der Zeilen und die Begründung. Die Matrix ist nur Planung; das sagt ihr Statuswort.
 */
export const interactionAccessMatrix = {
  matrix: 'Berechtigungen',
  resource: 'Ressource',
  /** Die eindeutige Beschriftung einer Zelle; bei gleichen Namen mit den IDs. */
  cell: (role: string, resource: string) => `${role} · ${resource}`,
  cellWithIds: (role: string, resource: string, roleId: string, resourceId: string) =>
    `${role} · ${resource} (${roleId} · ${resourceId})`,
  levels: { none: 'Kein Zugriff', read: 'Lesen', write: 'Bearbeiten' },
  /** Wie viele Zellen eine Stufe haben, etwa „Lesen 2“. */
  counted: (level: string, count: number) => `${level} ${count}`,
  order: 'Reihenfolge',
  orders: { given: 'Wie vorgeschlagen', name: 'Nach Name' },
  reason: 'Begründung',
  /** Der Zustand der Begründung als Wort. */
  reasonStates: { needed: 'Begründung nötig', given: 'Begründet' },
  proposal: 'Vorschlag · nicht angewendet'
}

export type InteractionAccessMatrixMessages = typeof interactionAccessMatrix
