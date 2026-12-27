// Bausteine für `scripts/dev/live.mjs`: Zustand der gestarteten Dev-App, Profil und
// Befehlszeile. Ohne Playwright und ohne Prozesse, damit sie sich einzeln prüfen lassen.
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

/** Hier liegen Zustand, Protokoll und Bilder der Live-Prüfung, außerhalb des Repos. */
export const liveRoot = (base = tmpdir()) => join(base, 'minimap-live')

/** Der Port, unter dem die Dev-App ihr DevTools-Protokoll anbietet. */
const defaultPort = 9333

/**
 * Die Befehlszeile: der Befehl, seine Wörter und die Schalter `--name=wert`
 * oder `--name` (dann `true`).
 * @param {readonly string[]} argv
 */
export function parseLiveArgs(argv) {
  /** @type {string[]} */
  const words = []
  /** @type {Record<string, string | true>} */
  const flags = {}
  for (const arg of argv) {
    const flag = /^--([\w-]+)(?:=(.*))?$/.exec(arg)
    if (flag) flags[flag[1] ?? ''] = flag[2] ?? true
    else words.push(arg)
  }
  const [command = 'help', ...rest] = words
  return { command, words: rest, flags }
}

/**
 * Die Dateien eines frischen Profils: Die Startseite nennt `folder` als zuletzt
 * benutzte Umgebung (öffnen per Klick), und die App bietet keine Einrichtung an. Ohne Ordner startet sie
 * mit leerer Startseite.
 * @param {string | undefined} folder
 * @param {number} now
 */
export function seedProfile(folder, now) {
  /** @type {Record<string, string>} */
  const files = { 'settings.json': JSON.stringify({ setupAutoOffer: false }) }
  if (folder) files['environments.json'] = JSON.stringify([{ path: resolve(folder), openedAt: now }])
  return files
}

/**
 * Die Argumente für `electron-vite dev`: Remote-Debugging und, nach `--`, das
 * Profil der App. Mit dem eigenen Profil greift die Sperre gegen eine zweite
 * Instanz nicht: Die Minimap des Nutzers darf daneben offen sein. Ohne Profil
 * nimmt die App das echte des Nutzers.
 * @param {number} port
 * @param {string | undefined} profile
 */
export function devArgs(port, profile) {
  const debug = ['dev', '--remoteDebuggingPort', String(port)]
  return profile ? [...debug, '--', `--user-data-dir=${profile}`] : debug
}

/**
 * Raster für den Kontaktbogen eines Films: höchstens `columns` Bilder je Zeile.
 * @param {number} count
 * @param {number} columns
 */
export function sheetGrid(count, columns = 4) {
  const cols = Math.max(1, Math.min(columns, count))
  return { cols, rows: Math.ceil(count / cols) }
}

/** @param {Record<string, string | true>} flags */
const text = (flags, name) => (typeof flags[name] === 'string' ? /** @type {string} */ (flags[name]) : undefined)

/**
 * Optionen von `start`: Port (Vorgabe 9333), echtes Profil (`--profile=real`) und der Ordner,
 * der im Testprofil als Umgebung eingetragen wird.
 * @param {Record<string, string | true>} flags
 */
export function startOptions(flags) {
  return {
    port: Number(text(flags, 'port') ?? defaultPort),
    real: flags.profile === 'real',
    folder: text(flags, 'folder')
  }
}

/**
 * Optionen von `film`: Bilder, Abstand in ms, jedes wievielte auf den Kontaktbogen, Ausschnitt.
 * @param {Record<string, string | true>} flags
 */
export function filmOptions(flags) {
  return {
    frames: Number(text(flags, 'frames') ?? 40),
    every: Number(text(flags, 'every') ?? 150),
    step: Number(text(flags, 'step') ?? 5),
    clip: text(flags, 'clip')
  }
}

/**
 * Breite eines PNG in Pixeln, aus dem IHDR-Kopf (Bytes 16 bis 19).
 * @param {Uint8Array} bytes
 */
export function pngWidth(bytes) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(16)
}

/**
 * Spalten des Kontaktbogens: so viele Bilder nebeneinander, dass er etwa 2400 Pixel breit
 * bleibt, mindestens eins, höchstens vier.
 * @param {number} width Breite eines Bildes in Pixeln
 */
export function sheetColumns(width) {
  return Math.max(1, Math.min(4, Math.floor(2400 / Math.max(1, width))))
}

/** @typedef {{ pid: number, ppid: number, command: string }} ProcessRow */

/**
 * Prozessliste aus `ps -A -o pid=,ppid=,args=` (macOS, Linux).
 * @param {string} text
 * @returns {ProcessRow[]}
 */
export function parsePs(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/))
    .filter((match) => match !== null)
    .map(([, pid, ppid, command]) => ({ pid: Number(pid), ppid: Number(ppid), command: command ?? '' }))
}

/**
 * Prozessliste aus PowerShell `Get-CimInstance Win32_Process | Select ProcessId, ParentProcessId,
 * CommandLine | ConvertTo-Json` (Windows). Ein einzelner Prozess kommt als Objekt, nicht als Liste.
 * @param {string} json
 * @returns {ProcessRow[]}
 */
export function parseCimJson(json) {
  /** @type {unknown} */
  let data
  try {
    data = JSON.parse(json || '[]')
  } catch {
    return []
  }
  const rows = Array.isArray(data) ? data : [data]
  return rows
    .filter((row) => row && typeof row === 'object')
    .map((row) => ({
      pid: Number(row.ProcessId),
      ppid: Number(row.ParentProcessId),
      command: typeof row.CommandLine === 'string' ? row.CommandLine : ''
    }))
}

/**
 * Die Sessions, an die sich die Live-App hängt: `claude attach <id>` unter ihrem eigenen Prozess,
 * gleich wie tief. Fremde `claude attach`, etwa aus der Minimap des Nutzers, zählen nicht.
 * @param {ProcessRow[]} processes
 * @param {number} root Prozess der Live-App (`state.pid`)
 * @returns {string[]}
 */
export function attachedSessions(processes, root) {
  const children = new Map()
  for (const row of processes) children.set(row.ppid, [...(children.get(row.ppid) ?? []), row])
  const ids = []
  const queue = [...(children.get(root) ?? [])]
  for (let row = queue.shift(); row; row = queue.shift()) {
    const match = row.command.match(/claude(?:\.exe)?"?\s+attach\s+([\w-]+)/i)
    if (match?.[1]) ids.push(match[1])
    queue.push(...(children.get(row.pid) ?? []))
  }
  return [...new Set(ids)]
}
