// Aufteilung der E2E-Suite für tests/e2e/parallel.mjs (wie viele Teile zugleich und welche) und für die Teile der
// CI (`run.mjs --shard=<i>/<n>`).
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { secondsFor } from './e2e-timings.mjs'

/** So enden die Spec-Dateien. */
export const SPEC_SUFFIX = '.e2e.mjs'

/**
 * Die Ordner der ersten Stufe unter tests/e2e/ (playwright.config.mjs): Eigenschaften ohne Auslöser
 * und Journeys nach Jobs (docs/e2e-teststrategie.md).
 */
export const SPEC_FOLDERS = ['eigenschaften', 'jobs']

/**
 * Die Spec-Dateien der ersten Stufe, relativ zu `e2e` (tests/e2e/) mit `/`, in der Reihenfolge, in
 * der Playwright sie fährt: alphabetisch nach Pfad, also `eigenschaften/` vor `jobs/`.
 * @param {string} e2e
 * @returns {string[]}
 */
export function stageSpecs(e2e) {
  return SPEC_FOLDERS.flatMap((folder) =>
    readdirSync(join(e2e, folder), { recursive: true, encoding: 'utf8' })
      .filter((name) => name.endsWith(SPEC_SUFFIX))
      .map((name) => `${folder}/${name.replace(/\\/g, '/')}`)
  ).sort()
}

/** Ein Teil braucht etwa so viel Speicher und so viele Kerne (AGENTS.md, Ressourcen). */
const BYTES_PER_JOB = 2 * 1024 ** 3
const CORES_PER_JOB = 2
/** Mehr Teile lohnen kaum: Jeder startet seine App, und die Fälle eines Teils laufen nacheinander. */
const MAX_JOBS = 4

/**
 * Wie viele Teile der ersten Stufe zugleich laufen: `--jobs=<n>`, sonst so viele, wie
 * Kerne und freier Speicher tragen, ein Teil Reserve für die übrigen Stufen, ein Viertel
 * des Speichers bleibt frei.
 * @param {string | undefined} requested
 * @param {{ cores: number, freeBytes: number }} machine
 */
export function e2eJobs(requested, { cores, freeBytes }) {
  const asked = Number(requested)
  if (requested !== undefined && Number.isInteger(asked) && asked >= 1) return asked
  const byMemory = Math.floor((freeBytes * 0.75) / BYTES_PER_JOB) - 1
  const byCores = Math.floor(cores / CORES_PER_JOB) - 1
  return Math.max(1, Math.min(MAX_JOBS, byMemory, byCores))
}

/**
 * Der Name einer Datei, die tests/e2e/run.mjs zu den Protokollen legt: `<stufe>-<art>.json`, mit Teil
 * `<stufe>-<teil>-<art>.json`. Der Teil ist die Nummer aus `--part=<i>` oder `--shard=<i>/<n>`. Arten: `result`
 * (Bericht von Playwright), `list` (Fallliste vor dem Lauf), `verdict` (Urteil, scripts/lib/e2e-expected.mjs),
 * `contract-mismatches` (was nicht zum Vertrag passte, testing/29; als `.log`), `wiederholung` (die einzeln mit Trace
 * wiederholten Fälle, scripts/lib/e2e-repeat.mjs; endet bewusst nicht auf `-result.json`, damit Zeiten und Nachtlauf
 * die Wiederholung nicht als eigenen Lauf zählen).
 * @param {string} stage
 * @param {string | undefined} part
 * @param {'result' | 'list' | 'verdict' | 'contract-mismatches' | 'wiederholung'} [kind]
 */
export function reportName(stage, part, kind = 'result') {
  return `${stage}${part ? `-${part}` : ''}-${kind}.${kind === 'contract-mismatches' ? 'log' : 'json'}`
}

/**
 * Der Ordner für die Ausgaben von Playwright (`outputDir`: `error-context.md`, Traces) einer Stufe und eines Teils
 * unter den Protokollen. Playwright leert ihn zu Beginn jedes Laufs; teilten sich Stufen oder gleichzeitige Teile
 * einen, löschte jeder Lauf die Ausgaben der anderen.
 * @param {string} stage
 * @param {string | undefined} part
 */
export function outputName(stage, part) {
  return `playwright-${stage}${part ? `-${part}` : ''}`
}

/**
 * Die Läufe von tests/e2e/run.mjs: je Teil der ersten Stufe einer, dazu einer für
 * die übrigen Stufen (real, sprache, englisch) nacheinander. Mit `chunks` (aus `e2eChunks`)
 * bekommt jeder Teil seine Dateien mit `--files` und seine Nummer mit `--part`, sonst teilt
 * Playwright nach Fällen (`--shard`). `verdict` ist das Urteil des Teils, das parallel.mjs
 * für das Wiederholen liest.
 * @param {number} jobs
 * @param {readonly { files: readonly string[] }[]} [chunks]
 * @returns {{ label: string, args: string[], verdict?: string }[]}
 */
export function e2eParts(jobs, chunks) {
  const fake = chunks
    ? chunks.map(({ files }, index) => ({
        label: `fake ${index + 1}/${chunks.length}`,
        args: ['--stage=fake', `--part=${index + 1}`, `--files=${files.join(',')}`],
        verdict: reportName('fake', String(index + 1), 'verdict')
      }))
    : Array.from({ length: jobs }, (_, index) => ({
        label: `fake ${index + 1}/${jobs}`,
        args: ['--stage=fake', `--shard=${index + 1}/${jobs}`],
        verdict: reportName('fake', String(index + 1), 'verdict')
      }))
  return [...fake, { label: 'übrige', args: ['--skip-stage=fake'] }]
}

/**
 * Teilt die Spec-Dateien in höchstens `parts` Teile nach gemessener Zeit. Die Dateien eines
 * Teils teilen sich eine App und hinterlassen einander Zustand; deshalb bleiben Reihenfolge und
 * Nachbarschaft wie im seriellen Lauf (alphabetisch, wie Playwright sie fährt): Jeder Teil ist
 * ein zusammenhängendes Stück der Liste. Unter diesen Teilungen gilt die mit dem kürzesten
 * längsten Teil. Kein Teil bleibt leer, bei weniger Dateien als Teilen gibt es weniger Teile.
 * Ohne Messung (`timings` leer) `undefined`: Dann gilt die Teilung nach Fällen.
 * @param {readonly string[]} specs Pfade relativ zu tests/e2e/ (`stageSpecs`)
 * @param {Readonly<Record<string, number>>} timings Sekunden je Datei (tests/e2e/timings.json)
 * @param {number} parts
 * @returns {{ files: string[], seconds: number }[] | undefined}
 */
export function e2eChunks(specs, timings, parts) {
  const ordered = [...specs].sort()
  const seconds = secondsFor(ordered, timings)
  if (!seconds || !ordered.length) return undefined
  return cutPoints(seconds, Math.max(1, Math.min(parts, ordered.length))).map(([from, to]) => ({
    files: ordered.slice(from, to),
    seconds: Math.round(seconds.slice(from, to).reduce((sum, value) => sum + value, 0))
  }))
}

/**
 * Die Dateien des Teils `index` von `total` der ersten Stufe für `run.mjs --shard=<i>/<n>` in der CI: dieselbe Teilung
 * nach gemessener Zeit wie in parallel.mjs (`e2eChunks`), damit die Teile etwa gleich lang laufen (infrastructure/21).
 * Eine Datei ohne Messung zählt mit dem Median der gemessenen. Ohne jede Messung `undefined`: Dann teilt Playwright
 * nach Fällen. Gibt es weniger Teile als `total` (weniger Dateien als Teile), bekommt ein überzähliger ein leeres Array.
 * @param {readonly string[]} specs Pfade relativ zu tests/e2e/ (`stageSpecs`)
 * @param {Readonly<Record<string, number>>} timings Sekunden je Datei (tests/e2e/timings.json)
 * @param {number} index 1 ≤ index ≤ total
 * @param {number} total
 * @returns {string[] | undefined}
 */
export function timedShard(specs, timings, index, total) {
  const chunks = e2eChunks(specs, timings, total)
  if (!chunks) return undefined
  return chunks[index - 1]?.files ?? []
}

/** Ab dieser Verschiebung eines Teils schlägt der Nachtlauf neue Zeiten vor (testarchitektur/70). */
export const SHIFT_LIMIT = 0.1

/**
 * Wie weit sich die Teile verschieben, wenn die CI nach `next` statt nach `known` teilt. Beide Teilungen werden mit
 * den neuen Zeiten gerechnet: Ein Lauf auf einem schnelleren Rechner verschiebt so nichts, nur ein anderes Verhältnis
 * der Dateien zueinander. `shift` ist die größte Änderung eines Teils, bezogen auf seine bisherige Länge.
 * @param {readonly string[]} specs Pfade relativ zu tests/e2e/ (`stageSpecs`)
 * @param {Readonly<Record<string, number>>} known bisherige Zeiten (tests/e2e/timings.json)
 * @param {Readonly<Record<string, number>>} next neue Zeiten
 * @param {number} parts
 * @returns {{ before: number[], after: number[], shift: number }}
 */
export function timingShift(specs, known, next, parts) {
  const ordered = [...specs].sort()
  const measured = secondsFor(ordered, next) ?? []
  const seconds = new Map(ordered.map((file, index) => [file, measured[index] ?? 0]))
  /** @param {Readonly<Record<string, number>>} timings */
  const lengths = (timings) =>
    (e2eChunks(ordered, timings, parts) ?? []).map(({ files }) =>
      Math.round(files.reduce((sum, file) => sum + (seconds.get(file) ?? 0), 0))
    )
  const before = lengths(known)
  const after = lengths(next)
  // Ohne bisherige Teilung (keine timings.json) ist jede neue eine volle Verschiebung.
  const shift =
    before.length < after.length
      ? 1
      : Math.max(0, ...before.map((length, index) => Math.abs((after[index] ?? 0) - length) / Math.max(length, 1)))
  return { before, after, shift }
}

/**
 * Die Grenzen der besten zusammenhängenden Teilung (kleinste größte Summe), als `[von, bis)`.
 * `best[k][i]`: der längste Teil, wenn die ersten `i` Dateien in `k` Teile gehen; `start[k][i]`:
 * wo dabei der letzte Teil beginnt.
 * @param {readonly number[]} seconds
 * @param {number} count 1 ≤ count ≤ seconds.length
 * @returns {[number, number][]}
 */
function cutPoints(seconds, count) {
  const prefix = seconds.reduce((sums, value) => [...sums, (sums.at(-1) ?? 0) + value], [0])
  const n = seconds.length
  const best = [prefix.map(() => Infinity), prefix.map((sum) => sum)]
  /** @type {number[][]} */
  const start = [[], prefix.map(() => 0)]
  for (let k = 2; k <= count; k++) {
    const previous = best[k - 1] ?? []
    const row = prefix.map(() => Infinity)
    const from = prefix.map(() => 0)
    for (let end = k; end <= n; end++) {
      const cut = lastPart(prefix, previous, k - 1, end)
      row[end] = cut.cost
      from[end] = cut.start
    }
    best.push(row)
    start.push(from)
  }
  /** @type {[number, number][]} */
  const bounds = []
  let end = n
  for (let k = count; k >= 1; k--) {
    const begin = start[k]?.[end] ?? 0
    bounds.unshift([begin, end])
    end = begin
  }
  return bounds
}

/**
 * Der beste Beginn des letzten Teils, wenn die ersten `end` Dateien in `before + 1` Teile gehen.
 * @param {readonly number[]} prefix
 * @param {readonly number[]} previous `best[before]`
 * @param {number} before
 * @param {number} end
 */
function lastPart(prefix, previous, before, end) {
  let found = { cost: Infinity, start: before }
  for (let begin = before; begin < end; begin++) {
    const cost = Math.max(previous[begin] ?? Infinity, (prefix[end] ?? 0) - (prefix[begin] ?? 0))
    if (cost < found.cost) found = { cost, start: begin }
  }
  return found
}

/**
 * Der Kern der ersten Stufe (`--kern`): die Hauptwege in etwa drei Minuten, für die innere
 * Schleife der Agenten. Das erste Fenster und je Job seine wichtigsten Journeys; gewählt nach
 * den Zeiten eines ganzen Laufs (testing/54: etwa 140 s in den Fällen).
 */
export const KERN = [
  'eigenschaften/erstes-fenster',
  'jobs/01-projekt-aufnehmen/ordner-oeffnen',
  'jobs/02-sehen-wo-ich-gebraucht-werde/raster-ueberblicken',
  'jobs/02-sehen-wo-ich-gebraucht-werde/ueber-den-session-baum',
  'jobs/03-mit-einer-session-arbeiten/neue-session-starten',
  'jobs/03-mit-einer-session-arbeiten/session-oeffnen-und-tippen',
  'jobs/04-projektdateien-lesen-und-aendern/datei-aendern-und-speichern',
  'jobs/04-projektdateien-lesen-und-aendern/datei-ansehen',
  'jobs/05-agenten-kontext-geben/datei-auf-die-session-ziehen',
  'jobs/06-nebeneinander-arbeiten/felder-anordnen',
  'jobs/06-nebeneinander-arbeiten/session-daneben-oeffnen',
  'jobs/07-backlog-steuern/backlog-ueberblicken',
  'jobs/07-backlog-steuern/ticket-weiterschieben',
  'jobs/08-parallel-in-worktrees-arbeiten/session-im-eigenen-worktree',
  'jobs/09-agenten-koordinieren/nachrichten-lesen',
  'jobs/10-etwas-finden/session-suchen',
  'jobs/11-eine-shell-nutzen/shell-oeffnen',
  'jobs/12-nichts-verlieren/beendete-session-zurueckholen'
]

/**
 * Die Spec-Dateien, auf die ein Lauf beschränkt ist: `--files=07,raster` oder `--kern`; ohne
 * beides `undefined`, also alle. Siehe `fileFilters`.
 * @param {readonly string[]} argv
 */
export function e2eFiles(argv) {
  const files = argv.find((arg) => arg.startsWith('--files='))?.slice('--files='.length)
  return fileFilters(argv.includes('--kern') ? KERN : (files?.split(',') ?? []))
}

/** Ein Pfadtrenner im Filter, `/` oder `\`. */
const SEPARATOR = '[\\\\/]'

/**
 * Filter für Playwright auf die Spec-Dateien der ersten Stufe, mit beiden Pfadtrennern. Ein Name
 * ohne `/` ist der Anfang eines Ordners unter jobs/ oder einer Datei unter eigenschaften/ (`07`,
 * `raster`); ein Name mit `/` der Anfang des Pfads relativ zu tests/e2e/
 * (`jobs/07-backlog-steuern/ticket`). Endet er auf `.e2e.mjs`, wählt er genau diese Datei. Ohne
 * Namen `undefined`.
 * @param {readonly string[]} names
 * @returns {string[] | undefined}
 */
export function fileFilters(names) {
  const chosen = names.filter(Boolean)
  if (!chosen.length) return undefined
  return chosen.map((name) => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replaceAll('/', SEPARATOR)
    const folder = name.includes('/') ? '' : `(?:${SPEC_FOLDERS.join('|')})${SEPARATOR}`
    return `${SEPARATOR}e2e${SEPARATOR}${folder}${escaped}${name.endsWith(SPEC_SUFFIX) ? '' : '.*\\.e2e\\.mjs'}$`
  })
}

/** Mehr gescheiterte Fälle wiederholt `parallel.mjs` nicht einzeln: Dann ist etwas grundsätzlich kaputt. */
export const MAX_REPEATS = 5
