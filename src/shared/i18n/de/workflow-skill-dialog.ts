/**
 * „Als Skill speichern …“ in der Bibliothek (workflows/32, S10, S12, S15–S17): Menü, Dialog je Ziel und
 * der Zustand als Wort an der Zeile. Keine erklärenden Sätze.
 */
export const workflowSkillDialog = {
  menu: { save: 'Als Skill speichern …', update: 'Skill aktualisieren …', remove: 'Skill entfernen …' },
  titles: { save: 'Als Skill speichern', update: 'Skill aktualisieren', remove: 'Skill entfernen' },
  confirm: { save: 'Speichern', update: 'Aktualisieren', replace: 'Ersetzen', remove: 'Entfernen' },
  cancel: 'Abbrechen',
  close: 'Schließen',
  language: 'Sprache',
  targets: 'Ziele',
  otherAgents: 'weitere',
  row: 'Skill',
  rowCount: (written: number, expected: number) => `${written} von ${expected}`,
  states: {
    missing: 'nicht eingerichtet',
    current: 'aktuell',
    outdated: 'veraltet',
    modified: 'abweichend',
    foreign: 'fremd'
  },
  modified: { edited: 'von Hand geändert', renamed: 'Workflow umbenannt' },
  foreign: {
    unmarked: 'ohne Marker',
    'other-workflow': 'anderer Workflow',
    link: 'Verweis',
    unreadable: 'unlesbar'
  },
  installed: (version: string) => (version ? 'installiert ' + version : 'ohne Fassung'),
  renameTo: (path: string) => '→ ' + path,
  changes: { added: 'neu', changed: 'geändert', removed: 'entfällt' },
  diff: (path: string) => 'Diff ' + path,
  noChanges: 'Keine Änderungen',
  lost: 'Handänderungen gehen verloren',
  removes: 'Wird entfernt',
  errors: 'Formfehler',
  hints: 'Hinweise',
  error: {
    'skill-file-missing': 'SKILL.md fehlt',
    'frontmatter-invalid': 'Frontmatter ungültig',
    'name-invalid': 'Name ungültig',
    'name-not-folder': (name: string, folder: string) => `Name ${name} ≠ Ordner ${folder}`,
    'description-empty': 'Beschreibung leer',
    'description-too-long': (length: number) => `Beschreibung zu lang · ${length} / 1024 Zeichen`,
    'key-not-allowed': (key: string) => `Schlüssel nicht erlaubt · ${key}`,
    'too-many-lines': (lines: number) => `SKILL.md zu lang · ${lines} / 500 Zeilen`,
    'reference-too-deep': (path: string) => `Verweis zu tief · ${path}`
  },
  hint: {
    'file-missing': (path: string, element: string) => `Datei fehlt · ${path} · ${element}`,
    'skill-missing': (skill: string, element: string) => `Skill fehlt · ${skill} · ${element}`,
    'setting-dropped': (settings: readonly ('model' | 'effort')[], element: string) =>
      `${settings.includes('model') ? (settings.includes('effort') ? 'Modell, Aufwand entfallen' : 'Modell entfällt') : 'Aufwand entfällt'} · ${element}`,
    'loop-without-limit': (flow: string) => `Grenze setzen · ${flow}`,
    'placeholder-command': (command: string, element: string) => `Platzhalter ersetzen · ${command} · ${element}`
  },
  reasons: {
    foreign: 'fremder Ordner',
    'skill-modified': 'abweichend',
    'skill-invalid': 'Formfehler',
    'file-changed': 'Ordner geändert',
    'not-installed': 'nicht eingerichtet',
    'not-renamed': 'nicht umbenannt',
    'name-taken': 'Name vergeben',
    'write-failed': 'Schreiben gescheitert',
    'rollback-failed': 'Schreiben gescheitert, nicht ganz zurückgenommen',
    'rename-incomplete': 'alter Ordner bleibt',
    'not-published': 'nicht mehr veröffentlicht'
  },
  changed: 'Ordner geändert · neuer Stand',
  loading: 'Wird gelesen …',
  failed: 'Lesen gescheitert',
  notOpen: 'Kein Ordner offen',
  notPublished: 'Keine veröffentlichte Fassung'
}
