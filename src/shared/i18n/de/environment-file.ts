import type { DocKey, EnvironmentProblem, EnvironmentWriteReason, FieldKey } from '../../environment-file/model'

/** Abschnitt „Ordner“ der Einstellungen: `ENVIRONMENT.md` der Umgebung (ADR 0038). */
export const environmentFile = {
  /** Der Stand der Datei als Wort. */
  states: { missing: 'fehlt', valid: 'gültig', partial: 'teilweise ungültig', invalid: 'ungültig' },
  problems: {
    'no-head': 'ohne Frontmatter',
    unreadable: 'Frontmatter unlesbar',
    version: 'andere Fassung',
    outside: 'Verweis nach außen',
    'too-large': 'Frontmatter zu groß'
  } satisfies Record<EnvironmentProblem, string>,
  fields: {
    name: 'Name',
    docs: 'Dokumente',
    backlog: 'Backlog',
    whiteboards: 'Whiteboards',
    setup: 'Einrichten'
  } satisfies Record<FieldKey, string>,
  docs: {
    product: 'Produkt',
    glossary: 'Glossar',
    decisions: 'Entscheidungen',
    design: 'Design',
    architecture: 'Architektur'
  } satisfies Record<DocKey, string>,
  /** Ein Feld, das nicht taugte und als nicht gesetzt gilt. */
  invalidField: 'ungültig',
  create: 'Anlegen …',
  save: 'Speichern …',
  discard: 'Verwerfen',
  open: 'Öffnen',
  diff: {
    createTitle: '„ENVIRONMENT.md“ anlegen?',
    saveTitle: '„ENVIRONMENT.md“ ändern?',
    create: 'Anlegen',
    save: 'Speichern'
  },
  reasons: {
    'folder-not-open': 'Kein Ordner offen',
    changed: 'Die Datei hat sich geändert.',
    exists: 'Die Datei gibt es schon.',
    'invalid-head': 'Frontmatter unlesbar, nichts geschrieben.',
    'invalid-fields': 'Ein Feld ist ungültig.',
    refused: 'Die Datei liegt außerhalb des Ordners.',
    failed: 'Nicht gespeichert.'
  } satisfies Record<EnvironmentWriteReason, string>
}

export type EnvironmentFileMessages = typeof environmentFile
