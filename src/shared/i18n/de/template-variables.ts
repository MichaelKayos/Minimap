/** Die Beschreibungen der Vorlagenvariablen im Katalog der Einstellungen, je ID (`src/shared/template-variables/`). */
export const templateVariables = {
  file: 'Pfad des Tickets; in einer Session ohne Feature die Erwähnung der Datei',
  ticket: 'Pfad des Tickets; im neuen Feature das erste Ticket oder die Spezifikation',
  references: 'Dateireferenzen des Tickets als Liste mit Überschrift',
  task: 'Auftrag nach Phase und Typ des Tickets',
  spec: 'Spezifikation des Features',
  name: 'Titel des Features oder des Epics',
  folder: 'Ordner des Features',
  feature: 'Titel des Features',
  featureFolder: 'Ordner des Features, auch in einer Session im Ticket',
  epicTitle: 'Titel des Epics',
  description: 'Beschreibung des Features oder des Epics',
  epic: 'ID des Epics',
  features: 'Features des Epics, je eine Zeile',
  worktree: 'Name des Worktrees',
  branch: 'Aktueller Branch; im Worktree dessen Branch, ohne Git-Repository leer',
  base: 'Basis des Worktrees, sonst der Hauptzweig des Repositorys',
  project: 'Name des Projekts (Ordner der Umgebung)',
  environment: 'Pfad der Umgebung',
  date: 'Heutiges Datum (JJJJ-MM-TT)',
  language: 'Sprache der App (de, en)',
  provider: 'Anbieter der Session',
  model: 'Gewähltes Modell; leer ohne Wahl',
  ticketTitle: 'Titel des Tickets',
  ticketStatus: 'Status des Tickets',
  ticketType: 'Typ des Tickets',
  column: 'Spalte des Tickets im Board',
  tickets: 'Ordner der Tickets',
  section: 'Minimap-Abschnitt der Agenten-Datei'
}

export type TemplateVariableMessages = typeof templateVariables
