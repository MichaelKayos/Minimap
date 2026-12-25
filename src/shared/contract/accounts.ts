/**
 * Vertrag der Konten in den Einstellungen (mehrere-konten/02, 06, ADR 0037): auflisten, eintragen, umbenennen,
 * entfernen, ihren Zustand lesen und im Terminal an- und abmelden (mehrere-konten/07).
 * Ohne `clients`: Nur ein Fenster ruft ihn, nie eine Erweiterung, die CLI oder ein Agent. Eine E-Mail-Adresse und die
 * gehashte Kontokennung stehen in keinem Eintrag.
 */
import * as v from 'valibot'
import { ACCOUNT_REASONS, accountSchema, accountState, accountView } from '../accounts/account'
import { LOGIN_ACTIONS, LOGIN_METHODS, LOGIN_REASONS } from '../accounts/login'
import { instanceId } from '../sessions/provider-target'
import { event, message, none, nothing, request } from './define'
import { terminalConnection } from './terminal'
import { size } from './values'

// Die Eingaben haben hier nur Grenzen; Form und Grund prüft das Register.
const typedName = v.pipe(v.string(), v.maxLength(200))
const reason = v.picklist(ACCOUNT_REASONS)
const loginReason = v.picklist(LOGIN_REASONS)
const method = v.picklist(LOGIN_METHODS)
const saved = v.union([v.object({ account: accountView }), v.object({ reason })])

export const accounts = {
  /** Alle Konten in der Reihenfolge des Eintragens, das erste Konto vorn. */
  list: request('accounts.list', { in: none, out: v.array(accountView), reads: true }),
  /**
   * Trägt einen Ordner als Konto ein, einen vorhandenen so, wie er ist. Fehlt er, kommt `folder-missing`; erst mit
   * `create` (nach der Bestätigung des Nutzers) legt Minimap ihn leer an.
   */
  add: request('accounts.add', {
    in: v.object({
      provider: accountSchema.entries.provider,
      name: typedName,
      folder: v.pipe(v.string(), v.maxLength(4096)),
      create: v.boolean()
    }),
    out: saved
  }),
  rename: request('accounts.rename', { in: v.object({ id: instanceId, name: typedName }), out: saved }),
  /** Trägt das Konto nur aus Minimap aus, der Ordner bleibt. `running`: wie viele seiner Sessions noch laufen. */
  remove: request('accounts.remove', {
    in: v.object({ id: instanceId }),
    out: v.union([v.object({ removed: v.literal(true) }), v.object({ reason, running: v.exactOptional(v.number()) })])
  }),
  /**
   * Liest den Kontozustand neu, ein Konto nach dem anderen; ohne `id` für alle. Was sich ändert, kommt mit `changed`.
   * Der eine Weg zum Zustand für Einstellungen, Anmeldung und Startdialog (mehrere-konten/06 bis 08).
   */
  check: request('accounts.check', { in: v.object({ id: v.exactOptional(instanceId) }), out: nothing }),
  /** Was die installierte CLI des Kontos laut `--help` zum An- und Abmelden anbietet; ohne `methods` keine Anmeldung. */
  loginOptions: request('accounts.login-options', {
    in: v.object({ id: instanceId }),
    out: v.union([v.object({ methods: v.array(method), signOut: v.boolean() }), v.object({ reason: loginReason })]),
    reads: true
  }),
  /**
   * Meldet das Konto in einem Terminal dieses Fensters an oder ab, mit dem Befehl seiner CLI. Der Kern meldet das
   * Terminal mit `terminal.opened` für `connection`; Ausgabe und Eingabe gehen über `terminal.*`. Die Antwort kommt erst
   * mit seinem Ende: `done`, ob der Befehl ohne Fehler endete, und der danach neu gelesene Kontozustand. Mit `reason`
   * startete nichts; `running`: wie viele Sessions das Abmelden aufhalten. Einstellungen und Startdialog warten so auf
   * dieselbe Weise (mehrere-konten/08, 11).
   */
  login: request('accounts.login', {
    in: v.object({
      id: instanceId,
      action: v.picklist(LOGIN_ACTIONS),
      method: v.exactOptional(method),
      size,
      connection: terminalConnection
    }),
    out: v.union([
      v.object({ done: v.boolean(), state: v.exactOptional(accountState) }),
      v.object({ reason: loginReason, running: v.exactOptional(v.number()) })
    ])
  }),
  /** Das Fenster zeigt das Terminal dieser Verbindung nicht mehr, auch bevor es offen ist: Der Befehl darin endet. */
  closeLogin: message('accounts.close-login', { in: v.object({ connection: terminalConnection }), reads: true }),
  /** Der Ordnerdialog des Systems für „Wählen …“; der Pfad für die Anzeige, im Heimatordner mit `~`. */
  chooseFolder: request('accounts.choose-folder', {
    in: none,
    out: v.union([v.object({ folder: v.string() }), v.object({ reason: v.literal('cancelled') })]),
    reads: true
  }),
  /** Die Liste nach jeder Änderung, auch aus einem anderen Fenster. */
  changed: event('accounts.changed', v.array(accountView), { role: 'state' })
}
