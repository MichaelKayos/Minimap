import type { RemovedPart, TemplateBlock } from '../../interactions/templates/clean'
import type { TemplateScope } from '../../interactions/templates'
import type { ToolFunction } from '../../interactions/tool-functions'

/**
 * Bibliothek der Entscheidungen (agent-driven-interactions/23): Anheften, Werkzeuge, eigene Vorlagen mit
 * Bereinigungsvorschau und der Katalog der Bausteine unter „Komponenten“. Status immer als Wort.
 */
export const interactionLibrary = {
  pin: 'Anheften',
  unpin: 'Lösen',
  saveTool: 'Als Werkzeug speichern',
  tool: 'Werkzeug',
  tools: 'Werkzeuge',
  openTool: 'Öffnen',
  notSaved: 'Nicht gespeichert',
  nameTaken: 'Name schon vergeben',
  blocks: 'Bausteine',
  example: 'MCP-Beispiel',
  exampleAnswer: 'Antwort',
  origins: { app: 'App', personal: 'Persönlich', project: 'Projekt', team: 'Team', own: 'Eigene' } satisfies Record<
    TemplateScope,
    string
  >,
  originLabel: 'Herkunft',
  saveTemplate: 'Als Vorlage speichern',
  cleanup: 'Bereinigungsvorschau',
  name: 'Name',
  kept: 'Bleibt',
  removed: 'Entfernt',
  removedParts: {
    answers: 'Antworten',
    drafts: 'Lokale Entwürfe',
    session: 'Session und Umgebung',
    grants: 'Freigaben',
    links: 'Verknüpfungen',
    annotations: 'Markierungen',
    versions: 'Frühere Fassungen',
    expiry: 'Ablaufdatum',
    request_keys: 'Anfrageschlüssel'
  } satisfies Record<RemovedPart, string>,
  count: (count: number) => `(${count})`,
  keptType: (type: string) => `Typ ${type}`,
  keptField: (name: string) => `Feld ${name}`,
  keptPath: (path: string) => `Pfad ${path}`,
  templateBlocks: {
    embedded_code: 'Eingebetteter Code',
    component_definition: 'Komponente dieser Umgebung'
  } satisfies Record<TemplateBlock, string>,
  notCleanable: 'Nicht bereinigbar',
  save: 'Vorlage speichern',
  cancel: 'Abbrechen',
  saved: 'Gespeichert',
  remove: 'Entfernen',
  removeForever: 'Endgültig entfernen',
  checked: 'Geprüft',
  blocked: 'Gesperrt',
  rejected: 'Abgewiesene Dateien',
  noTemplates: 'Keine eigenen Vorlagen',
  functions: {
    view: 'Ansehen',
    draft: 'Auswahl vorbereiten',
    learn: 'Lernmodus',
    selftest: 'Selbsttest',
    navigate: 'Navigieren',
    versions: 'Versionen',
    send: 'Antwort senden',
    research: 'Rückfrage',
    share: 'Ergebnis teilen',
    objection: 'Widerspruch',
    followup: 'Folgeauftrag',
    comment: 'Markierung an den Agenten',
    live: 'Live-Freigabe'
  } satisfies Record<ToolFunction, string>,
  local: 'Lokal',
  needsAgent: 'Braucht Agent',
  /** Ob die Session des Werkzeugs läuft; eine Bindung an den Agenten zeigt die Liste nicht. */
  connected: 'Session läuft',
  offline: 'Ohne laufende Session'
}

export type InteractionLibraryMessages = typeof interactionLibrary
