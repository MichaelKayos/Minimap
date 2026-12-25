import type { AccountReason } from '../../accounts/account'
import type { LoginReason } from '../../accounts/login'

/** Die Konten der Anbieter (mehrere-konten/06): Liste in den Einstellungen und Wörter der Kontozustände. */
export const accounts = {
  add: 'Konto hinzufügen …',
  name: 'Name',
  folder: 'Ordner',
  choose: 'Wählen …',
  create: 'Hinzufügen',
  createFolder: (folder: string) => `${folder} leer anlegen?`,
  createConfirm: 'Anlegen',
  rename: 'Umbenennen',
  renameOf: (name: string) => `„${name}“ umbenennen`,
  save: 'Speichern',
  remove: 'Entfernen',
  removeOf: (name: string) => `„${name}“ entfernen`,
  removeQuestion: (name: string) => `„${name}“ aus Minimap entfernen?`,
  running: (name: string, count: number) =>
    count === 1 ? `Eine Session von „${name}“ läuft.` : `${count} Sessions von „${name}“ laufen.`,
  close: 'Schließen',
  signIn: 'Anmelden …',
  signInOf: (name: string) => `„${name}“ anmelden …`,
  signOut: 'Abmelden …',
  signOutOf: (name: string) => `„${name}“ abmelden …`,
  /** Statt des Kontozustands, solange das Terminal offen ist. */
  inTerminal: { 'sign-in': 'Anmeldung im Terminal', 'sign-out': 'Abmeldung im Terminal' },
  methodQuestion: 'Womit anmelden?',
  methods: { subscription: 'Abo', console: 'Console (API)' },
  loginFailed: { 'sign-in': 'Anmeldung nicht abgeschlossen', 'sign-out': 'Abmeldung nicht abgeschlossen' },
  loginReasons: {
    'unknown-account': 'Konto nicht mehr eingetragen',
    'not-offered': 'Befehl fehlt in der installierten CLI',
    unreadable: 'Hilfe der CLI nicht lesbar',
    'sessions-running': 'Sessions laufen',
    'sessions-unknown': 'Laufende Sessions nicht feststellbar',
    busy: 'Schon in einem Terminal offen',
    cancelled: 'Abgebrochen',
    failed: 'Befehl nicht gestartet'
  } satisfies Record<LoginReason, string>,
  /** Feld im Startdialog (mehrere-konten/08). */
  account: 'Konto',
  cancelSignIn: 'Anmeldung abbrechen',
  defaultAccount: 'Standardkonto',
  /** Das Standardkonto, das nicht mehr eingetragen ist (mehrere-konten/08). */
  removed: 'Entferntes Konto',
  /** Welche Konten in diesem Projekt gelten (mehrere-konten/18). */
  onlyChosen: 'Nur ausgewählte Konten',
  chosen: 'Konten in diesem Projekt',
  offHere: (name: string) => `${name} · in diesem Projekt aus`,
  /** Durch die Auswahl eines Ordners darüber oder des Hauptprojekts eines Worktrees aus. */
  offAbove: (names: readonly string[]) => `Durch das übergeordnete Projekt aus: ${names.join(', ')}`,
  /** Über der Sessionliste, solange sie unvollständig ist (mehrere-konten/03). */
  unread: (names: readonly string[]) => `Sessions von ${names.map((name) => `„${name}“`).join(', ')} nicht lesbar`,
  states: {
    'signed-in': 'angemeldet',
    'signed-out': 'abgemeldet',
    unreachable: 'nicht erreichbar',
    duplicate: (name: string) => `gleiches Konto wie „${name}“`
  },
  reasons: {
    'invalid-name': 'Name ungültig',
    'duplicate-name': 'Name vergeben',
    'folder-not-absolute': 'Kein vollständiger Pfad',
    'folder-missing': 'Ordner fehlt',
    'not-a-folder': 'Kein Ordner',
    'folder-failed': 'Ordner nicht zugänglich',
    'duplicate-folder': 'Ordner schon eingetragen',
    'unknown-account': 'Konto nicht mehr eingetragen',
    'first-account': 'Das erste Konto bleibt',
    'sessions-running': 'Sessions laufen',
    'sessions-unknown': 'Laufende Sessions nicht feststellbar',
    unsaved: 'Nicht gespeichert'
  } satisfies Record<AccountReason, string>
}
