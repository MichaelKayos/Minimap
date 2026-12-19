// Was der Treiber je System anders tun muss, damit eine Journey auf jedem System gleich lautet
// (testing/64, ADR 0023). Journeys und Eigenschaften fragen das System nicht selbst ab (ESLint-Regel
// `e2e/no-platform-checks`); was nur unter einem System gilt, prüfen Unit-, Komponenten- und PTY-Tests im
// Job „Plattform“. Die Journeys laufen unter Linux bei jedem Pull Request, nachts unter macOS und Windows.
import { chmod, open, stat } from 'node:fs/promises'
import { projectName } from '../fixtures/fixtures.mjs'
import { Key, byRole, inPage, keys, page, restartApp, waitUntil } from './harness.mjs'
import { host } from './driver.mjs'
import { isMac, isWindows } from './shared.mjs'

/** Die Taste der App-Kürzel für `keys()` und `click({ modifiers })`: Cmd unter macOS, sonst Strg. */
export const primaryKey = isMac ? Key.Meta : Key.Control

/** Dieselbe Taste für `host.window.pressKey`. */
export const primaryModifier = isMac ? 'meta' : 'control'

/** Die Tasten, die gewählte Einträge im Explorer löschen: Cmd+Rückschritt unter macOS, sonst Entf. */
export const deleteKeys = isMac ? [Key.Meta, Key.Backspace] : [Key.Delete]

/** Zurück im Verlauf der Ansichten (`history-back`, app-rahmen/30): Cmd+[ unter macOS, sonst Alt+←. */
export const historyBackKeys = isMac ? [Key.Meta, '['] : [Key.Alt, Key.ArrowLeft]

/**
 * Kopiert die Markierung im Terminal mit dem Fokus. Unter macOS kopiert Cmd+C über das Menü des Systems,
 * das echte Tasten im Test nicht erreichen; dort löst der Treiber dasselbe Kopieren aus. Sonst Strg+C.
 */
export async function copyTerminalSelection() {
  if (isMac) await inPage(() => document.execCommand('copy'))
  else await keys(Key.Control, 'c')
}

/**
 * Öffnet oder schließt die Übersicht der Tastenkürzel wie ihr Kürzel. Unter macOS ist es Cmd+/ im
 * Menü des Systems, das echte Tasten im Test nicht erreichen: Der Treiber wählt den Menüeintrag. Sonst F1
 * im Fenster (`host.window.pressKey`: erst an die Seite, nur wenn sie sie nicht abfängt, ans Menü).
 */
export const toggleKeyOverview = () =>
  isMac ? host.menu.clickIdOnPage('key-overview', page()) : host.window.pressKey(projectName, 'F1', [])

/**
 * Öffnet die Seite Einstellungen wie ihr Kürzel (app-rahmen/84). Unter macOS ist es Cmd+, im Menü des Systems, das
 * echte Tasten im Test nicht erreichen: Der Treiber wählt den Menüeintrag. Sonst Strg+, im Fenster
 * (`host.window.pressKey`: erst an die Seite, nur wenn sie sie nicht abfängt, ans Menü).
 */
export const pressSettingsKey = () =>
  isMac ? host.menu.clickIdOnPage('go-settings', page()) : host.window.pressKey(projectName, ',', ['control'])

/**
 * Bestätigt die Rückfrage „„<title>“ beenden?“, wo die App sie stellt. Unter Windows fragt sie vor dem
 * Trennen eines offenen Terminals auch bei einer wartenden Session; sonst nur bei *läuft* (geprüft in den
 * Unit-Tests der Rückfrage).
 */
export async function confirmStopWhereAsked(title) {
  if (isWindows) await byRole('button', 'Beenden', byRole('alertdialog', `„${title}“ beenden?`)).click()
}

/** Wie die Shell der E2E (`fake-shell.cjs`) einen gezogenen Pfad bekommt: unter Windows wie PowerShell, sonst POSIX. */
export const shellQuotedPath = (path) => (isWindows ? `"${path}" ` : `'${path}' `)

/** Der Befehl zum Installieren von Claude Code, den die Fehlerbehebung auf diesem System kopiert. */
export const installCommand = isWindows
  ? 'irm https://claude.ai/install.ps1 | iex'
  : 'curl -fsSL https://claude.ai/install.sh | bash'

/**
 * Hält einen Ordner an seinem Platz, sodass Papierkorb und Umbenennen daran scheitern, und gibt die Freigabe
 * zurück. Unter Windows hält die offene Datei `inside` den Ordner, sonst fehlen im Ordner `parent` darüber
 * die Rechte.
 */
export async function pinFolder({ parent, inside }) {
  if (isWindows) {
    const handle = await open(inside, 'r')
    return () => handle.close()
  }
  const { mode } = await stat(parent)
  await chmod(parent, 0o555)
  return () => chmod(parent, mode)
}

/**
 * Wartet, bis das Schließen des letzten Fensters gewirkt hat wie ohne Tray, und startet die App neu (app-rahmen/80,
 * testarchitektur/68). Unter Windows und Linux endet dann der Hauptprozess. Unter macOS bleibt die App ohne Fenster im
 * Dock (`quitsWhenAllClosed`, geprüft in `tests/unit/main/app/window-lifecycle.test.ts`): Der Treiber wartet, bis
 * kein Fenster mehr offen ist, während der Hauptprozess weiter antwortet, und beendet sie dann selbst.
 */
export async function restartAfterLastWindowClosed() {
  if (!isMac) return restartApp({ afterCrash: true })
  await waitUntil(async () => (await host.window.count()) === 0, { timeoutMsg: 'Ein Fenster blieb offen.' })
  await restartApp()
}
