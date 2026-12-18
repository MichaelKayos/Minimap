/**
 * Ob unter Linux ein Statusbereich antwortet (app-rahmen/81, ADR 0025 „Linux
 * ohne Tray“): `new Tray` wirft etwa unter GNOME ohne AppIndicator nicht, das
 * Symbol bliebe aber unsichtbar. Der Tray gilt deshalb nur als vorhanden, wenn
 * auf dem Session-DBus der Name `org.kde.StatusNotifierWatcher` einen Besitzer
 * hat. Gefragt wird mit `gdbus`, sonst mit `dbus-send`, ohne Abhängigkeit von
 * npm. Fehlt beides, scheitert der Aufruf, läuft er in die Zeitgrenze oder ist
 * die Antwort nicht eindeutig „ja“: kein Tray, Schließen schließt wie bisher.
 */
import { execFile } from 'node:child_process'

/** Die Ausgabe des Aufrufs; `undefined`, wenn er fehlte, scheiterte oder zu lange brauchte. */
export type RunDbus = (file: string, args: readonly string[]) => Promise<string | undefined>

/** So lange darf ein Aufruf brauchen; die Antwort kommt sonst in wenigen Millisekunden. */
const DBUS_LIMIT_MS = 1_000

const WATCHER = 'org.kde.StatusNotifierWatcher'

const runDbus: RunDbus = (file, args) =>
  new Promise((resolve) => {
    execFile(file, [...args], { timeout: DBUS_LIMIT_MS, maxBuffer: 64 * 1024 }, (error, stdout) =>
      resolve(error ? undefined : stdout)
    )
  })

/**
 * Die Antwort auf `NameHasOwner` als ja oder nein: `(true,)` von `gdbus`, von
 * `dbus-send --print-reply` die Kopfzeile `method return …` und genau
 * `boolean true`. Alles andere, auch leer, gilt als nein.
 */
export function nameHasOwner(output: string): boolean {
  const lines = output
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  if (lines.length === 1) return lines[0] === '(true,)'
  return lines.length === 2 && lines[0]!.startsWith('method return ') && lines[1] === 'boolean true'
}

/** Einmal beim Start, bevor der Tray angelegt wird; erfüllt sich immer, nie mit einem Fehler. */
export async function statusNotifierWatched(run: RunDbus = runDbus): Promise<boolean> {
  const gdbus = await run('gdbus', [
    'call',
    '--session',
    '--dest',
    'org.freedesktop.DBus',
    '--object-path',
    '/org/freedesktop/DBus',
    '--method',
    'org.freedesktop.DBus.NameHasOwner',
    WATCHER
  ])
  if (gdbus !== undefined) return nameHasOwner(gdbus)
  const send = await run('dbus-send', [
    '--session',
    '--print-reply',
    '--dest=org.freedesktop.DBus',
    '/org/freedesktop/DBus',
    'org.freedesktop.DBus.NameHasOwner',
    `string:${WATCHER}`
  ])
  return send !== undefined && nameHasOwner(send)
}
