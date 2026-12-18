/**
 * Die Prozessliste unter macOS und Linux (terminal/49, terminal/74): ein `ps`
 * mit Befehlszeilen, CPU und Speicher für alle Terminals, die zugleich oder
 * kurz nacheinander fragen. Was davon unter einem Terminal läuft, rechnet
 * `processesBelow` (`process-tree.ts`) wie für das Beenden. Nur auf Anfrage,
 * nie laufend. Dieselbe Abfrage liest der Systemmonitor als Port
 * `SystemProcesses` für die Zeile „Claude Code“ (systemmonitor/03); der
 * Zusammenbau gibt beiden dieselbe `sharedProcessList`.
 */
import { execFile } from 'node:child_process'
import * as v from 'valibot'
import type { TreeAge } from '../../ports/pty'
import type { SystemProcesses } from '../../ports/system-processes'
import type { ProcessRow, ProcessTable } from './process-tree'

/** Die rohe Ausgabe von `ps`; `undefined`, wenn es scheiterte oder zu lange brauchte. */
export type ListProcesses = () => Promise<string | undefined>

/** So lange darf `ps` brauchen; danach gilt die Antwort als nicht feststellbar. */
const LIST_LIMIT_MS = 2_000

/**
 * So lange nach ihrem Start gilt eine Antwort von `ps` für jede weitere Frage
 * mit `recent` (terminal/74): Ein Systemmonitor, der alle Terminals kurz
 * nacheinander fragt, kostet so ein `ps`, nicht eines je Terminal. Fragen vor
 * dem Schließen oder Beenden (`fresh`) nehmen nie eine fertige Antwort: Ein
 * eben gestartetes `vim` fehlte darin, und das harte Ende träfe es ohne Rückfrage.
 */
export const TREE_MAX_AGE_MS = 1_000

/** `ps` unter macOS und Linux: alle Prozesse mit Elternteil, Gruppe, Terminal, CPU, Speicher und ganzer Befehlszeile. */
export const listProcesses: ListProcesses = () =>
  new Promise((resolve) => {
    execFile(
      'ps',
      // Je Spalte ein eigenes `-o`: Nach POSIX und unter macOS gilt nach `=` der Rest als Überschrift (`process-tree.ts`).
      [
        '-A',
        '-ww',
        '-o',
        'pid=',
        '-o',
        'ppid=',
        '-o',
        'pgid=',
        '-o',
        'tty=',
        '-o',
        'pcpu=',
        '-o',
        'rss=',
        '-o',
        'args='
      ],
      { timeout: LIST_LIMIT_MS, maxBuffer: 16 * 1024 * 1024 },
      (error, stdout) => resolve(error ? undefined : stdout)
    )
  })

/** `pcpu`: Prozent eines Kerns; mit Komma, wo `ps` die Sprache des Systems nimmt (macOS). */
const Cpu = v.pipe(
  v.string(),
  v.regex(/^\d+(?:[.,]\d+)?$/),
  v.transform((text) => Number(text.replace(',', '.'))),
  v.number(),
  v.finite()
)

/** `rss`: der belegte Arbeitsspeicher in KiB, hier in Bytes. */
const Memory = v.pipe(
  v.string(),
  v.regex(/^\d+$/),
  v.transform((text) => Number(text) * 1024),
  v.number(),
  v.safeInteger()
)

/** Ein Wert aus `ps`, der nicht passt, fehlt; der Prozess bleibt. */
function measured<T>(schema: v.GenericSchema<string, T>, text: string): T | undefined {
  const parsed = v.safeParse(schema, text)
  return parsed.success ? parsed.output : undefined
}

/**
 * Liest `ps -o pid= -o ppid= -o pgid= -o tty= -o pcpu= -o rss= -o args=`;
 * Zeilen, die nicht passen, fallen weg.
 */
export function parseProcessList(text: string): ProcessRow[] {
  return text.split('\n').flatMap((line) => {
    const match = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(\S+)\s+(\S+)(?:\s(.*))?$/.exec(line)
    if (!match) return []
    const [, pid, ppid, pgid, tty, pcpu, rss, command] = match
    const cpu = measured(Cpu, pcpu!)
    const memory = measured(Memory, rss!)
    return [
      {
        pid: Number(pid),
        ppid: Number(ppid),
        pgid: Number(pgid),
        tty: tty!,
        ...(cpu === undefined ? {} : { cpu }),
        ...(memory === undefined ? {} : { memory }),
        command: (command ?? '').trim()
      }
    ]
  })
}

/**
 * Eine Abfrage für alle, die fragen, während sie läuft, und mit `recent` bis
 * `TREE_MAX_AGE_MS` nach ihrem Start: 20 Shells kosten ein `ps`. Eine
 * gescheiterte Abfrage gilt nur für die, die auf sie gewartet haben.
 */
export function sharedProcessList(list: ListProcesses, now: () => number = Date.now): SharedProcessList {
  let latest: { since: number; running: boolean; table: Promise<ProcessTable | undefined> } | undefined
  const usable = (age: TreeAge): boolean =>
    latest !== undefined && (latest.running || (age === 'recent' && now() - latest.since < TREE_MAX_AGE_MS))
  return (age = 'fresh') => {
    if (latest && usable(age)) return latest.table
    const asked = {
      since: now(),
      running: true,
      table: list()
        .then((text) => (text === undefined ? undefined : parseProcessList(text)))
        .catch(() => undefined)
    }
    latest = asked
    void asked.table.then((table) => {
      asked.running = false
      if (table === undefined && latest === asked) latest = undefined
    })
    return asked.table
  }
}

/** Die geteilte Abfrage (`sharedProcessList`), wie `unixPty` und `psSystemProcesses` sie nehmen; Vorgabe `fresh`. */
export type SharedProcessList = (age?: TreeAge) => Promise<ProcessTable | undefined>

/** Der Port `SystemProcesses` unter macOS und Linux: dieselbe Abfrage wie `tree('recent')`, kein zweites `ps`. */
export function psSystemProcesses(processList: SharedProcessList): SystemProcesses {
  return { list: () => processList('recent') }
}

/**
 * Unter Windows keine Prozessliste des Systems (systemmonitor/03): ohne neue
 * native Abhängigkeit nur über eine PowerShell je Takt, und ohne Elternkette
 * (`tasklist`) nicht verlässlich von den Terminals zu trennen.
 */
export const noSystemProcesses: SystemProcesses = { list: async () => undefined }
