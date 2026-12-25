/**
 * Die neuen Texte der Kontenliste und der Kontowahl, de und en. Beim Bau ziehen sie in den Katalog
 * (`src/shared/i18n/<sprache>/provider-settings.ts`, unter `accounts`). Die Wörter der Kontozustände stehen im Entwurf
 * (`specs/konten.md`, Kontozustände). Was der Katalog schon hat (Kontingentfenster, „Abbrechen“, Namen der Anbieter)
 * nimmt der Entwurf von dort.
 */
import { useClickdummy } from '@clickdummy/kit'

const de = {
  section: 'Konten',
  account: 'Konto',
  add: 'Konto hinzufügen …',
  name: 'Name',
  folder: 'Ordner',
  choose: 'Wählen …',
  create: 'Hinzufügen',
  createFolder: (folder: string) => `${folder} leer anlegen?`,
  createConfirm: 'Anlegen',
  rename: 'Umbenennen',
  save: 'Speichern',
  remove: 'Entfernen',
  removeQuestion: (name: string) => `„${name}“ aus Minimap entfernen?`,
  removeRefused: (name: string, count: number) =>
    count === 1 ? `Eine Session von „${name}“ läuft.` : `${count} Sessions von „${name}“ laufen.`,
  close: 'Schließen',
  nameTaken: 'Name vergeben',
  signIn: 'Anmelden …',
  signingIn: 'Anmeldung im Terminal',
  signOut: 'Abmelden',
  defaultAccount: 'Standardkonto',
  isDefault: 'Standard',
  noAccount: 'ohne Konto',
  codexCli: 'CLI',
  codexChat: 'Chat in Minimap',
  ollamaLocal: 'Lokaler Server',
  reachable: 'erreichbar',
  states: {
    'signed-in': 'angemeldet',
    'signed-out': 'abgemeldet',
    limited: (time: string) => `Limit bis ${time}`,
    unreachable: 'nicht erreichbar',
    duplicate: (name: string) => `gleiches Konto wie „${name}“`
  }
}

const en: typeof de = {
  section: 'Accounts',
  account: 'Account',
  add: 'Add account …',
  name: 'Name',
  folder: 'Folder',
  choose: 'Choose …',
  create: 'Add',
  createFolder: (folder) => `Create ${folder} empty?`,
  createConfirm: 'Create',
  rename: 'Rename',
  save: 'Save',
  remove: 'Remove',
  removeQuestion: (name) => `Remove "${name}" from Minimap?`,
  removeRefused: (name, count) =>
    count === 1 ? `A session of "${name}" is running.` : `${count} sessions of "${name}" are running.`,
  close: 'Close',
  nameTaken: 'Name taken',
  signIn: 'Sign in …',
  signingIn: 'Signing in in the terminal',
  signOut: 'Sign out',
  defaultAccount: 'Default account',
  isDefault: 'Default',
  noAccount: 'no account',
  codexCli: 'CLI',
  codexChat: 'Chat in Minimap',
  ollamaLocal: 'Local server',
  reachable: 'reachable',
  states: {
    'signed-in': 'signed in',
    'signed-out': 'signed out',
    limited: (time) => `limit until ${time}`,
    unreachable: 'unreachable',
    duplicate: (name) => `same account as "${name}"`
  }
}

export type AccountTexts = typeof de

export function accountTexts(): AccountTexts {
  return useClickdummy().language === 'en' ? en : de
}
