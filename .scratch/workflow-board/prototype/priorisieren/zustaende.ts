/** Zustände, Randfälle und Hinweis des Clickdummys workflow-board/priorisieren (Ticket 59). */
import type { EdgeCase } from '@clickdummy/kit'

/** Zustände mit ihrer Beschriftung im Panel; der erste gilt ohne Hash. */
export const states: Record<string, string> = {
  uebersicht: 'Feature Backlog',
  'epic-ziehen': 'Epic mitten im Ziehen',
  epic: 'Epic „Software Design“ geöffnet',
  'feature-ziehen': 'Feature im Epic mitten im Ziehen',
  menue: 'Kontextmenü eines Features',
  weitere: 'Weitere Features',
  suche: 'Suche aktiv (ziehen aus)',
  board: 'Board „Always on Agents“ (Autopilot)',
  bearbeiten: '„Feature bearbeiten“ mit Schalter Autopilot'
}

/** Randfälle; ihre Daten setzt main.ts, die Schalter lesen `isOn`. */
export const edgeCases: Record<string, EdgeCase> = {
  lokal: { label: 'Ohne .minimap/workflow.json' },
  'ohne-epics': { label: 'Ohne Epics' },
  'lange-namen': { label: 'Lange Namen' }
}

export const hint =
  'Epic-Karten und Feature-Zeilen ziehen; Alt+↑/↓ an einer fokussierten Karte; ⋯ oder Rechtsklick für Nach oben/unten ' +
  'und Autopilot. Die Seitenleiste folgt der Reihenfolge. Was die App schreiben würde, steht im Protokoll.'
