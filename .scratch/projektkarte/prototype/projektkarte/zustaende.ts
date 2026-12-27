/**
 * Zustände und Randfälle des Clickdummys der Projektkarte. Die Karte liest erfundene Daten (`daten.ts`), keine Antworten
 * des Vertrags: Den Bereich `project-map.*` gibt es noch nicht (projektkarte/02). Darum ändern Randfälle keine Antworten.
 */
import type { EdgeCase } from '@clickdummy/kit'

export const states: Record<string, string> = {
  minimap: 'Minimap · Design-Studio auf der Karte',
  objekte: 'Studio · Objekte und Einträge',
  auftrag: 'Studio · Auftrag vorbereiten',
  workflows: 'Studio · Workflows im ECS',
  systeme: 'Studio · Idee, Systemmodell und Simulation',
  inventar: 'Studio · Runtimes und Watcher',
  zugriff: 'Studio · Erweiterungen, CLI und MCP',
  funktion: 'Studio · Funktion ausprobieren',
  ecs: 'Studio · ECS-Bausteine',
  graph: 'Studio · Regelgraph kopieren und ausprobieren',
  nachweise: 'Studio · Prüfnachweise',
  uebersicht: 'Übersicht: Ideen und Features mit Zahlen',
  nah: 'Nah: Tickets, Sessions, Worktrees, Pull Requests',
  herkunft: 'Herkunft einer abgezweigten Session (Codex)',
  'braucht-dich': 'Erste Session, die dich braucht',
  liste: 'Liste (Baumtabelle)'
}

/** Was ein Zustand an Ansicht, Zoom und Auswahl setzt. */
export function stateView(
  name: string,
  firstWaiting: string | undefined
): { view: 'map' | 'list'; zoom: 'out' | 'in'; selected: string | undefined } {
  if (name === 'nah') return { view: 'map', zoom: 'in', selected: undefined }
  if (name === 'minimap') return { view: 'map', zoom: 'out', selected: 'design-studio' }
  if (name === 'workflows') return { view: 'map', zoom: 'out', selected: 'workflows' }
  if (['funktion', 'ecs', 'graph', 'nachweise'].includes(name))
    return { view: 'map', zoom: 'in', selected: 'design-studio/19' }
  if (name === 'herkunft') return { view: 'map', zoom: 'in', selected: 's2' }
  if (name === 'braucht-dich') return { view: 'map', zoom: 'in', selected: firstWaiting }
  if (name === 'liste') return { view: 'list', zoom: 'in', selected: undefined }
  return { view: 'map', zoom: 'out', selected: undefined }
}

export const edgeCases: Record<string, EdgeCase> = {
  leer: { label: 'Leerer Ordner (keine Ideen, keine Features)' },
  'lange-namen': { label: 'Sehr lange Namen' }
}

export const hint =
  'Tab führt in die Karte, Pfeile folgen links der Herkunft und rechts den Folgen, hoch und runter in der Spalte; ' +
  'Enter wählt, Esc hebt auf. + und - zoomen, N springt zur nächsten Session, die dich braucht. ' +
  'Design-Studio oder Ticket 19 wählen und im Studio öffnen. Esc führt zur Karte zurück. #last zeigt die Lastdaten.'
