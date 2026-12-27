/**
 * Die Texte des Sandbox-Projekts, so geformt wie ein Teil des Katalogs. Beim Bauen ziehen sie nach
 * `src/shared/i18n/de/sandbox.ts` und `src/shared/i18n/en/sandbox.ts` (sandbox-projekt/02); der Clickdummy ändert den
 * Katalog nicht. Nur Beschriftungen, Zustandswörter und Zahlen, keine Erklärsätze.
 */
import type { Language } from '@src/shared/i18n'

const de = {
  create: 'Sandbox-Projekt',
  chip: 'Sandbox',
  orphaned: 'Verwaist',
  notDeleted: 'Nicht gelöscht',
  unchanged: 'Unverändert',
  changes: (n: number) => (n === 1 ? '1 Änderung' : `${n} Änderungen`),
  sessions: (n: number) => (n === 1 ? '1 Session läuft' : `${n} Sessions laufen`),
  outside: 'Session außerhalb läuft',
  worktrees: (n: number) => (n === 1 ? '1 Worktree' : `${n} Worktrees`),
  keep: 'Behalten …',
  remove: 'Löschen',
  stopAndRemove: 'Stoppen und löschen',
  stays: 'Bleibt',
  removeTitle: (name: string) => `„${name}“ löschen?`,
  quitTitle: 'Minimap beenden?',
  quit: 'Beenden',
  cancel: 'Abbrechen',
  choiceOf: (name: string) => `Was mit „${name}“ geschieht`,
  name: (when: string) => `Sandbox · ${when}`
}

const en: typeof de = {
  create: 'Sandbox project',
  chip: 'Sandbox',
  orphaned: 'Orphaned',
  notDeleted: 'Not deleted',
  unchanged: 'Unchanged',
  changes: (n) => (n === 1 ? '1 change' : `${n} changes`),
  sessions: (n) => (n === 1 ? '1 session running' : `${n} sessions running`),
  outside: 'Session running outside',
  worktrees: (n) => (n === 1 ? '1 worktree' : `${n} worktrees`),
  keep: 'Keep …',
  remove: 'Delete',
  stopAndRemove: 'Stop and delete',
  stays: 'Stays',
  removeTitle: (name) => `Delete “${name}”?`,
  quitTitle: 'Quit Minimap?',
  quit: 'Quit',
  cancel: 'Cancel',
  choiceOf: (name) => `What happens to “${name}”`,
  name: (when) => `Sandbox · ${when}`
}

export type SandboxTexts = typeof de

export const sandboxTexts = (language: Language): SandboxTexts => (language === 'en' ? en : de)
