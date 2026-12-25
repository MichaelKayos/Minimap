// Die Grenze des App-Rahmens (oberflaechen-architektur/17): baut aus `.fallowrc.frame.jsonc` (Ordner), der Liste
// `scripts/quality/app-frame/classes.json` (einzelne Dateien) und den Ausgangslisten daneben die Zonen für fallow und
// vergleicht die gefundenen Importe des Rahmens in Bereiche mit den Ausgangslisten. `scripts/quality/quality.mjs` wendet
// das auf den Bericht von fallow an, `tests/lint/rahmen-liste.test.ts` auf den eigenen Importgraph. Dazu die Gegenrichtung
// (oberflaechen-architektur/18): die Listen der Dateien außerhalb des Rahmens, die einen Rahmen-Store importieren, geprüft
// in `tests/lint/importeure-der-rahmen-stores.test.ts`. Jede Liste nennt in ihrer ersten Zeile selbst, wie viele Einträge
// folgen (`Zeilen: <n>`), damit Umzüge verschiedener Bereiche nie dieselbe Datei ändern; welche Listen es geben darf, steht
// unten je Ordner. `compareImports` prüft beides für beide Ordner.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path/posix'
import { readBoundaryReport } from './app-frame-report.mjs'

const CONFIG = '.fallowrc.frame.jsonc'
const CLASSES = 'scripts/quality/app-frame/classes.json'

/**
 * Die beiden Ordner der Listen, je mit den Namen, die eine Liste dort haben darf (oberflaechen-architektur/17, Kriterium 4).
 * Sonst brächte eine neue Datei mit richtiger Zahl einen neuen Import unbemerkt mit. Ein Umzug lässt die Namen, wie sie
 * sind: Ist eine Liste leer und gelöscht, bleibt ihr Name stehen. Ein neuer Name lässt die Listen wachsen und braucht eine
 * Entscheidung.
 */
const IMPORTS = {
  folder: 'scripts/quality/app-frame/imports',
  names: [
    'accounts',
    'agent-access',
    'autopilot',
    'browser',
    'costs',
    'explorer',
    'git-bar',
    'ohne-bereich',
    'outside-import',
    'preview',
    'project-map',
    'sessions',
    'settings',
    'studio',
    'terminal',
    'whiteboard',
    'work-contexts',
    'workflow',
    'workflows',
    'worktrees'
  ]
}
const STORE_IMPORTERS = {
  folder: 'scripts/quality/app-frame/store-importers',
  names: [
    'accounts',
    'agent-access',
    'agent-inbox',
    'autopilot',
    'browser',
    'canvas',
    'common',
    'costs',
    'environment-file',
    'explorer',
    'extension-development',
    'git-bar',
    'git-review',
    'github-center',
    'harness-details',
    'host',
    'interactions',
    'ohne-bereich',
    'outside-import',
    'preview',
    'project-map',
    'pull-requests',
    'sessions',
    'settings',
    'studio-assistants',
    'studio',
    'system-monitor',
    'terminal',
    'whiteboard',
    'work-contexts',
    'workflow',
    'workflows',
    'worktrees'
  ]
}
const ARROW = ' → '
const COUNT = /^Zeilen: (\d+)$/

/**
 * Ob ein neuer Importeur eines Rahmen-Stores den Test scheitern lässt. In Stufe 0 des Plans meldet er ihn nur; scharf
 * stellt ihn oberflaechen-architektur/25, sobald es die schmale API des Rahmens gibt.
 */
const STORE_IMPORTERS_ENFORCED = false

/**
 * Eine Liste aus ihrem Text: `count` ist die Zahl aus der ersten Zeile (`Zeilen: <n>`), `lines` sind die Einträge danach
 * (sie beginnen mit `src/`), `strays` alle anderen, etwa eine zweite Zahl. Ohne lesbare Zahl ist `count` null; ein Eintrag
 * in der ersten Zeile zählt dann trotzdem zu `lines`. Leerzeilen zählen nicht.
 */
export function parseList(text) {
  const all = text.split(/\r?\n/).filter((line) => line !== '')
  const count = COUNT.exec(all[0] ?? '')
  const isEntry = (line) => line.startsWith('src/')
  return {
    count: count ? Number(count[1]) : null,
    lines: all.filter(isEntry),
    strays: all.slice(1).filter((line) => !isEntry(line))
  }
}

/**
 * Die Listen eines Ordners: Name der Datei ohne Endung → ihr Inhalt. Nur `.txt` direkt im Ordner ist eine Liste, was
 * anderswo steht, zählt nicht. Mit der letzten Liste verschwindet der Ordner aus Git; ein fehlender hat keine Listen.
 */
export function readLists(folder) {
  const files = existsSync(folder) ? readdirSync(folder) : []
  return new Map(
    files
      .filter((name) => name.endsWith('.txt'))
      .map((name) => [name.slice(0, -'.txt'.length), parseList(readFileSync(join(folder, name), 'utf8'))])
  )
}

/**
 * Die Ausgangslisten je Zielbereich: Name der Datei ohne Endung → ihre Zahl und ihre Einträge. `<von> → <nach>` ist ein
 * Import des Rahmens in den Bereich, eine Zeile ohne Pfeil eine Fachdatei des Bereichs, die noch im Ordner des Rahmens liegt.
 */
export const readFrameLists = () => readLists(IMPORTS.folder)

/**
 * Die Importeure der Rahmen-Stores je Bereich der importierenden Datei (A17): Name der Datei ohne Endung → ihre Zahl und
 * ihre Einträge `<von> → <store>`.
 */
export const readStoreImporterLists = () => readLists(STORE_IMPORTERS.folder)

/** Die Fachdateien im Ordner des Rahmens, die die Ausgangslisten nennen. */
export const areaFilesOf = (lists) =>
  [...lists.values()].flatMap(({ lines }) => lines).filter((line) => !line.includes(ARROW))

const readConfig = () => JSON.parse(readFileSync(CONFIG, 'utf8').replace(/^\s*\/\/.*$/gm, ''))

/** Die Zonen aus `.fallowrc.frame.jsonc`, ergänzt um die einzelnen Dateien aus `classes` und `areaFiles`. */
export function frameZones(classes, areaFiles) {
  const files = {
    'frame-area-files': areaFiles,
    frame: classes.frame,
    neutral: [...classes.common, ...classes.neutralShared.map((entry) => entry.replace(/\/$/, '/**'))]
  }
  return readConfig().boundaries.zones.map(({ name, patterns }) => ({
    name,
    patterns: [...patterns, ...(files[name] ?? [])]
  }))
}

/** Wo die erzeugte Konfiguration liegt: im Ordner von fallow, den Git nicht sieht. */
export const FRAME_CONFIG = '.fallow/app-frame.json'

/** Die vollständige Konfiguration für fallow als Text, bestimmt für `FRAME_CONFIG`. */
export function frameConfig() {
  const { boundaries, extends: parents, rules } = readConfig()
  const classes = JSON.parse(readFileSync(CLASSES, 'utf8'))
  return JSON.stringify({
    // fallow nimmt hier nur Pfade relativ zur Konfiguration.
    extends: parents.map((parent) => join('..', parent)),
    rules,
    boundaries: { ...boundaries, zones: frameZones(classes, areaFilesOf(readFrameLists())) }
  })
}

/** Was an der Zahl einer Liste zu tun ist; null, wenn sie stimmt. Eine Liste ohne Einträge gibt es nicht. */
function countAdvice({ count, lines }) {
  const now = lines.length
  if (now === 0) return 'Die Liste ist leer: die Datei löschen.'
  if (count === null) return `Die Zahl fehlt oder ist unlesbar: „Zeilen: ${now}“ als erste Zeile schreiben.`
  if (now > count)
    return `${now} statt ${count} Zeilen. Die Listen werden nur kürzer: die neue Zeile streichen und ihren Import lösen, nicht die Zahl erhöhen.`
  if (now < count)
    return `${now} statt ${count} Zeilen, also gestrichen: die Zahl in der ersten Zeile auf ${now} senken.`
  return null
}

/**
 * Was an den Listen selbst falsch ist, von ihren Zahlen abgesehen, als `<Datei>: <was zu tun ist>`: ein fremder Name, eine
 * Zeile, die kein Eintrag ist, und ein Eintrag, der schon weiter oben oder auf einer anderen Liste steht. Ohne das Letzte
 * hielte eine doppelte Zeile einen Platz für einen neuen Import frei.
 */
function listFlaws(lists, foreign, fileOf) {
  const rows = [...lists].flatMap(([area, { lines }]) => lines.map((line) => ({ area, line })))
  const repeated = rows.filter(({ line }, index) => rows.findIndex((row) => row.line === line) !== index)
  return [
    ...foreign.map(
      (area) =>
        `${fileOf(area)}: Eine neue Liste darf nicht dazukommen; die Datei löschen und ihre Importe lösen. Zieht nur eine gelistete Datei in einen Ordner ohne Liste um, gehört der Name in scripts/lib/app-frame.mjs und braucht eine Entscheidung. Bis dahin zählen ihre Einträge nicht.`
    ),
    ...[...lists].flatMap(([area, { strays }]) =>
      strays.map((line) => `${fileOf(area)}: Diese Zeile ist kein Eintrag, streichen: „${line}“`)
    ),
    ...repeated.map(
      ({ area, line }) => `${fileOf(area)}: Dieser Eintrag steht schon auf einer Liste, streichen: ${line}`
    )
  ]
}

/**
 * Vergleicht `found` mit den Listen eines Ordners (`IMPORTS` oder `STORE_IMPORTERS`): `added` sind Importe ohne Zeile,
 * `orphaned` Zeilen ohne Import, mit der Datei, in der sie stehen, `miscounts` die Listen mit falscher Zahl, `flaws` siehe
 * `listFlaws`, `missing` die erlaubten Listen ohne Datei. Eine Liste mit fremdem Namen deckt keinen Import.
 */
function compareImports(found, all, { folder, names }) {
  const fileOf = (area) => `${folder}/${area}.txt`
  const lists = [...all].filter(([area]) => names.includes(area))
  const foreign = [...all.keys()].filter((area) => !names.includes(area))
  const now = new Set(found)
  const entries = lists.flatMap(([area, { lines }]) =>
    lines.filter((line) => line.includes(ARROW)).map((line) => ({ file: fileOf(area), line }))
  )
  const listed = new Set(entries.map(({ line }) => line))
  return {
    added: [...now].filter((line) => !listed.has(line)).sort(),
    orphaned: entries.filter(({ line }) => !now.has(line)),
    miscounts: lists.flatMap(([area, list]) => {
      const advice = countAdvice(list)
      return advice ? [`${fileOf(area)}: ${advice}`] : []
    }),
    flaws: listFlaws(lists, foreign, fileOf),
    missing: names.filter((area) => !all.has(area)).map(fileOf),
    counts: `${now.size}, auf den Ausgangslisten: ${entries.length}.`
  }
}

/** Ein Abschnitt der Meldung: die Überschrift und eingerückt ihre Zeilen, nichts ohne Zeilen. */
const section = (heading, lines) => (lines.length > 0 ? [heading, ...lines.map((line) => `  ${line}`)] : [])

/**
 * Das Urteil über einen Vergleich: Alles ist ein Fehler, ein Import ohne Zeile (Überschrift `heading`) nur mit `enforced`.
 * Fehlende Listen allein sind keiner, so endet jeder Umzug; neben einem Import ohne Zeile nennt die Meldung sie, weil er
 * dann auch von einer gelöschten Liste stammen kann.
 */
function judge({ counts, ...result }, { heading, total, enforced }) {
  const { added, orphaned, miscounts, flaws, missing } = result
  const message = [
    ...section(heading, added),
    ...section(
      'Diese Listen gibt es nicht. Stand ein Import von oben auf einer davon, ist er nicht neu: die Liste zurückholen, bis er gelöst ist:',
      added.length > 0 ? missing : []
    ),
    ...section(
      `Diesen Import gibt es nicht mehr, die Zeile streichen (${orphaned.length}) und die Zahl in der ersten Zeile senken; ist die Datei umgezogen, stattdessen ihren Pfad in der Zeile ändern:`,
      orphaned.map(({ file, line }) => `${file}: ${line}`)
    ),
    ...section(`Die Zahl in der ersten Zeile passt nicht zur Liste (${miscounts.length}):`, miscounts),
    ...section(`An den Listen selbst stimmt etwas nicht (${flaws.length}):`, flaws),
    `${total}: ${counts}`
  ].join('\n')
  const wrong = orphaned.length + miscounts.length + flaws.length + (enforced ? added.length : 0)
  return { exit: wrong > 0 ? 1 : 0, ...result, message }
}

/**
 * Vergleicht die gefundenen Importe (`<von> → <nach>`) mit den Ausgangslisten (siehe `compareImports`). `message` nennt
 * alles auf Deutsch, `exit` ist bei jedem Unterschied 1.
 */
export function judgeFrameImports(found, lists) {
  const result = compareImports(found, lists, IMPORTS)
  return judge(result, {
    heading: `Neuer Import des App-Rahmens in einen Bereich (${result.added.length}); der Rahmen kennt keinen Bereich (docs/architecture.md, „Rahmen, gemeinsam, Bereich“):`,
    total: 'Importe des App-Rahmens in Bereiche',
    enforced: true
  })
}

/**
 * Urteil über den Lauf von `fallow architecture --boundaries --format json` mit `FRAME_CONFIG`. Ein gescheiterter Lauf oder
 * ein unlesbarer Bericht ergibt `exit` 2, sonst gilt `judgeFrameImports` für die gemeldeten Importe.
 */
export function judgeFrameRun({ status, stdout }, lists) {
  if (status !== 0 && status !== 1) {
    return { exit: 2, message: `fallow architecture ist gescheitert (Exit ${status ?? 'keiner'}): ${stdout}` }
  }
  const { found, message } = readBoundaryReport(stdout)
  return found ? judgeFrameImports(found, lists) : { exit: 2, message }
}

/**
 * Wie `judgeFrameImports` für die Importe von außerhalb des Rahmens in seine Stores (`<von> → <store>`). Ein Import ohne
 * Zeile steht in `message`, zählt für `exit` aber nur mit `enforced`. Bis dahin bleibt darum auch grün, wer eine Zeile oder
 * eine ganze Liste streicht, deren Import es noch gibt; die Meldung nennt den Import und die fehlende Liste.
 */
export function judgeStoreImporters(found, lists, enforced = STORE_IMPORTERS_ENFORCED) {
  const result = compareImports(found, lists, STORE_IMPORTERS)
  return judge(result, {
    heading: `Neuer Import eines Rahmen-Stores von außerhalb des Rahmens (${result.added.length})${enforced ? '' : ', nur gemeldet'}; die Listen sollen schrumpfen (docs/architecture.md, „Rahmen, gemeinsam, Bereich“):`,
    total: 'Importe von Rahmen-Stores außerhalb des Rahmens',
    enforced
  })
}
