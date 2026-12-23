/**
 * „Als Skill speichern …“ in der Bibliothek (workflows/32, S10, S12, S15–S17): Menü, Dialog je Ziel und
 * der Zustand als Wort an der Zeile. Keine erklärenden Sätze.
 */
export const workflowSkillDialog = {
  menu: { save: 'Save as skill …', update: 'Update skill …', remove: 'Remove skill …' },
  titles: { save: 'Save as skill', update: 'Update skill', remove: 'Remove skill' },
  confirm: { save: 'Save', update: 'Update', replace: 'Replace', remove: 'Remove' },
  cancel: 'Cancel',
  close: 'Close',
  language: 'Language',
  targets: 'Targets',
  otherAgents: 'others',
  row: 'Skill',
  rowCount: (written: number, expected: number) => `${written} of ${expected}`,
  states: {
    missing: 'not set up',
    current: 'current',
    outdated: 'outdated',
    modified: 'modified',
    foreign: "not Minimap's"
  },
  modified: { edited: 'edited by hand', renamed: 'workflow renamed' },
  foreign: {
    unmarked: 'no marker',
    'other-workflow': 'other workflow',
    link: 'link',
    unreadable: 'unreadable'
  },
  installed: (version: string) => (version ? 'installed ' + version : 'no version'),
  renameTo: (path: string) => '→ ' + path,
  changes: { added: 'new', changed: 'changed', removed: 'removed' },
  diff: (path: string) => 'Diff ' + path,
  noChanges: 'No changes',
  lost: 'Hand edits will be lost',
  removes: 'Will be removed',
  errors: 'Format errors',
  hints: 'Notes',
  error: {
    'skill-file-missing': 'SKILL.md missing',
    'frontmatter-invalid': 'Invalid frontmatter',
    'name-invalid': 'Invalid name',
    'name-not-folder': (name: string, folder: string) => `Name ${name} ≠ folder ${folder}`,
    'description-empty': 'Empty description',
    'description-too-long': (length: number) => `Description too long · ${length} / 1024 characters`,
    'key-not-allowed': (key: string) => `Key not allowed · ${key}`,
    'too-many-lines': (lines: number) => `SKILL.md too long · ${lines} / 500 lines`,
    'reference-too-deep': (path: string) => `Reference too deep · ${path}`
  },
  hint: {
    'file-missing': (path: string, element: string) => `File missing · ${path} · ${element}`,
    'skill-missing': (skill: string, element: string) => `Skill missing · ${skill} · ${element}`,
    'setting-dropped': (settings: readonly ('model' | 'effort')[], element: string) =>
      `${settings.includes('model') ? (settings.includes('effort') ? 'Model, effort' : 'Model') : 'Effort'} dropped · ${element}`,
    'loop-without-limit': (flow: string) => `Set a limit · ${flow}`,
    'placeholder-command': (command: string, element: string) => `Replace placeholder · ${command} · ${element}`
  },
  reasons: {
    foreign: "folder not Minimap's",
    'skill-modified': 'modified',
    'skill-invalid': 'format errors',
    'file-changed': 'folder changed',
    'not-installed': 'not set up',
    'not-renamed': 'not renamed',
    'name-taken': 'name taken',
    'write-failed': 'write failed',
    'rollback-failed': 'write failed, not fully undone',
    'rename-incomplete': 'old folder remains',
    'not-published': 'no longer published'
  },
  changed: 'Folder changed · new state',
  loading: 'Reading …',
  failed: 'Reading failed',
  notOpen: 'No folder open',
  notPublished: 'No published version'
}
