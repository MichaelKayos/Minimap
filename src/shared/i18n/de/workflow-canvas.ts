import { workflowInspector } from './workflow-inspector'

import { workflowSimulation } from './workflow-simulation'

import { workflowAssistant } from './workflow-assistant'

export const workflowCanvas = {
  assistant: workflowAssistant,
  simulation: workflowSimulation,
  fields: workflowInspector,
  close: 'Schließen',
  elements: 'Elemente',
  kinds: {
    start: 'Start',
    human: 'Mensch',
    agent: 'Agent',
    prompt: 'Prompt',
    service: 'Dienst',
    exclusive: 'Exklusive Verzweigung',
    parallel: 'Parallele Verzweigung',
    call: 'Aufruf',
    subprocess: 'Teilprozess',
    end: 'Ende',
    lane: 'Bahn'
  },
  undo: 'Rückgängig',
  redo: 'Wiederholen',
  layout: 'Layout',
  validate: 'Prüfen',
  valid: 'Keine Probleme gefunden.',
  inspector: 'Inspektor',
  connect: 'Verbinden',
  target: 'Ziel auswählen',
  append: 'Element anfügen',
  sequence: 'Sequenzfluss',
  condition: 'Bedingung',
  to: 'Ziel',
  from: 'Quelle',
  remove: 'Löschen',
  lane: 'Bahn',
  none: 'Keine',
  open: 'Teilprozess öffnen',
  copy: 'Kopieren',
  paste: 'Einfügen',
  fit: 'Einpassen',
  zoomIn: 'Vergrößern',
  zoomOut: 'Verkleinern',
  select: 'Element auswählen',
  invalid: 'Diese Änderung ist nicht möglich.',
  assigned: 'Zugewiesener Agent',
  suggestion: 'Vorgeschlagener Agent',
  findings: {
    shape: 'Ungültiges Format',
    duplicateId: 'Doppelte ID',
    invalidReference: 'Ungültiger Verweis',
    missingName: 'Name fehlt',
    multipleStarts: 'Nur ein Start je Prozess ist zulässig',
    unsupportedCompletion: 'Promptaufgaben unterstützen nur die ausdrückliche Bestätigung',
    missingStart: 'Start fehlt',
    missingEnd: 'Ende fehlt',
    unreachable: 'Nicht erreichbar',
    openPath: 'Kein Weg zum Ende',
    dependencyCycle: 'Zyklische Abhängigkeit',
    invalidSettings: 'Ungültige Einstellungen',
    missingCompletion: 'Abschlusskriterium fehlt',
    invalidCondition: 'Ungültige Bedingung',
    typeMismatch: 'Datentypen stimmen nicht überein'
  }
}
