/**
 * Neue Texte des Clickdummys kontakte/01, Deutsch und Englisch. Beim Bau ziehen sie in den Katalog
 * (`src/shared/i18n/<sprache>/contacts.ts`); bis dahin wählt `useContactWords()` nach der Sprache der App.
 * Was der Katalog schon hat (Neue Unterhaltung, Schließen, Bearbeiten, Abbrechen, Keine Treffer), kommt aus dem Katalog.
 */
import { computed, type ComputedRef } from 'vue'
import { currentLanguage, useMessages } from '@src/renderer/src/composables/use-i18n'

const de = {
  tab: 'Kontakte',
  search: 'Kontakte durchsuchen',
  allKinds: 'Alle',
  kinds: { person: 'Person', agent: 'Agent' },
  columns: { contact: 'Kontakt', role: 'Rolle', agent: 'Agent', state: 'Zustand' },
  me: 'Ich',
  problems: { faulty: 'fehlerhaft', orphaned: 'verwaist', duplicate: 'doppelt' },
  faults: { 'invalid-frontmatter': 'Frontmatter nicht lesbar', 'id-mismatch': 'ID passt nicht zum Dateinamen' },
  unknown: 'unbekannt',
  newContact: 'Kontakt anlegen',
  addMe: 'Als Kontakt im Projekt anlegen',
  card: {
    email: 'E-Mail',
    agent: 'Agent',
    connected: 'Verbunden mit',
    file: 'Datei',
    openInEditor: 'Im Editor öffnen',
    openAgent: 'Agentenprofil öffnen',
    delete: 'Löschen'
  },
  remove: {
    title: (name: string) => `„${name}“ löschen?`,
    body: 'Die Git-Historie bleibt.',
    action: 'Löschen'
  },
  form: {
    titleNew: 'Kontakt anlegen',
    titleEdit: 'Kontakt bearbeiten',
    kind: 'Art',
    name: 'Name',
    id: 'Kurzname',
    role: 'Rolle',
    email: 'E-Mail',
    optional: 'optional',
    agent: 'Agent',
    noAgent: 'Kein Agent',
    body: 'Profil',
    create: 'Anlegen',
    save: 'Speichern',
    idInvalid: 'nur Kleinbuchstaben, Ziffern und Bindestriche',
    idTaken: 'vergeben'
  },
  profile: {
    heading: 'Mein Profil',
    project: 'In diesem Ordner',
    none: 'kein Kontakt',
    found: (name: string) => `Kontakt gefunden: ${name}`,
    linked: 'verknüpft',
    differs: 'weicht ab',
    isMe: 'Das bin ich',
    update: 'Kontakt aktualisieren',
    openContact: 'Kontakt öffnen'
  },
  preview: {
    titleCreate: 'Als Kontakt im Projekt anlegen',
    titleUpdate: 'Kontakt aktualisieren',
    shared: 'Die Datei wird mit Git geteilt.',
    create: 'Anlegen',
    update: 'Aktualisieren'
  },
  delivery: { open: 'offen', answered: 'beantwortet' },
  /** Die leise Zeile über der Liste: Anzahl und Zustand, je ein Filter. */
  summary: { count: (count: number, problem: string) => `${count} ${problem}` }
}

export type ContactWords = typeof de

const en: ContactWords = {
  tab: 'Contacts',
  search: 'Search contacts',
  allKinds: 'All',
  kinds: { person: 'Person', agent: 'Agent' },
  columns: { contact: 'Contact', role: 'Role', agent: 'Agent', state: 'State' },
  me: 'Me',
  problems: { faulty: 'faulty', orphaned: 'orphaned', duplicate: 'duplicate' },
  faults: { 'invalid-frontmatter': 'Frontmatter unreadable', 'id-mismatch': 'ID does not match the file name' },
  unknown: 'unknown',
  newContact: 'New contact',
  addMe: 'Add me as a contact in this project',
  card: {
    email: 'Email',
    agent: 'Agent',
    connected: 'Connected with',
    file: 'File',
    openInEditor: 'Open in editor',
    openAgent: 'Open agent profile',
    delete: 'Delete'
  },
  remove: {
    title: (name: string) => `Delete “${name}”?`,
    body: 'The Git history stays.',
    action: 'Delete'
  },
  form: {
    titleNew: 'New contact',
    titleEdit: 'Edit contact',
    kind: 'Kind',
    name: 'Name',
    id: 'Short name',
    role: 'Role',
    email: 'Email',
    optional: 'optional',
    agent: 'Agent',
    noAgent: 'No agent',
    body: 'Profile',
    create: 'Create',
    save: 'Save',
    idInvalid: 'lowercase letters, digits and hyphens only',
    idTaken: 'taken'
  },
  profile: {
    heading: 'My profile',
    project: 'In this folder',
    none: 'no contact',
    found: (name: string) => `Contact found: ${name}`,
    linked: 'linked',
    differs: 'differs',
    isMe: 'This is me',
    update: 'Update contact',
    openContact: 'Open contact'
  },
  preview: {
    titleCreate: 'Add me as a contact in this project',
    titleUpdate: 'Update contact',
    shared: 'The file is shared through Git.',
    create: 'Create',
    update: 'Update'
  },
  delivery: { open: 'open', answered: 'answered' },
  summary: { count: (count: number, problem: string) => `${count} ${problem}` }
}

/** Die neuen Texte nach der Sprache der App; `useMessages()` hält die Sprache reaktiv. */
export function useContactWords(): ComputedRef<ContactWords> {
  const messages = useMessages()
  return computed(() => (messages.value && currentLanguage() === 'en' ? en : de))
}
