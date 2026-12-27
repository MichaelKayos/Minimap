// Gescheiterte E2E-Fälle eines CI-Laufs für `npm run ci:fehler` (testarchitektur/73, scripts/dev/ci-fehler.mjs):
// welches Ziel gemeint ist, welche Läufe und Jobs rot sind, welches Diagnose-Artefakt
// (`electron-e2e-diagnostics-<system>-<teil>`, .github/workflows/electron-e2e-plattform.yml) zu einem Job gehört
// und welche Fälle der JSON-Bericht von Playwright (`<stufe>-<teil>-result.json`) als gescheitert führt.
// Pur: `gh` und das Dateisystem bedient das Skript.
import { join } from 'node:path'
import * as v from 'valibot'
import { firstLine, specsOf } from './flakes.mjs'
import { OUTCOME_LABEL, readRepeats } from './e2e-repeat.mjs'

/**
 * @typedef {'missing-target' | 'invalid-target' | 'gh-missing' | 'not-logged-in' | 'not-found' | 'gh-failed'} CiReason
 * @typedef {{ kind: 'pr' | 'run', id: number }} Target
 * @typedef {{ databaseId: number, workflowName?: string, status?: string, conclusion?: string, createdAt?: string, url?: string }} RunEntry
 * @typedef {{ name: string, databaseId: number, conclusion?: string }} JobEntry
 * @typedef {{ file: string, line: number | undefined, title: string, message: string, contexts: string[], traces: string[] }} FailedCase
 * @typedef {{ kind: 'missing' | 'notRun' | 'skipped', path: string }} UnfinishedCase
 * Ein Fall, den das Urteil (`<stufe>-<teil>-verdict.json`, testarchitektur/69) als fehlend, nicht gelaufen oder
 * übersprungen führt; der Bericht nennt ihn nicht als gescheitert.
 * @typedef {{ path: string, outcome: import('./e2e-repeat.mjs').RepeatOutcome, contexts: string[], traces: string[] }} RepeatedSection
 * Ein Fall, den run.mjs nach dem roten ersten Durchgang einzeln mit Trace wiederholte (scripts/lib/e2e-repeat.mjs).
 * @typedef {{ job: JobEntry, artifacts: string[], cases: FailedCase[], unfinished?: UnfinishedCase[],
 *   repeats?: RepeatedSection[] }} JobSection
 */

/**
 * JSON aus einem Text; unlesbarer Text ergibt `undefined`, keinen Fehler.
 * @param {string} text
 * @returns {unknown}
 */
export function parseJson(text) {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** Ab dieser Größe ist eine bloße Zahl die ID eines Laufs, darunter die Nummer eines Pull Requests. */
const RUN_ID_FROM = 1_000_000

/**
 * Das Ziel: Nummer eines Pull Requests (`68`, `#68`, Link auf `/pull/68`) oder ID eines Laufs
 * (lange Zahl, Link auf `/actions/runs/<id>`).
 * @param {string | undefined} text
 * @returns {Target | { reason: CiReason }}
 */
export function parseTarget(text) {
  const value = (text ?? '').trim()
  if (!value) return { reason: 'missing-target' }
  const run = /\/actions\/runs\/(\d+)/.exec(value)
  if (run) return { kind: 'run', id: Number(run[1]) }
  const pull = /\/pull\/(\d+)/.exec(value)
  if (pull) return { kind: 'pr', id: Number(pull[1]) }
  const number = /^#?(\d+)$/.exec(value)
  if (!number) return { reason: 'invalid-target' }
  const id = Number(number[1])
  return { kind: id >= RUN_ID_FROM ? 'run' : 'pr', id }
}

const RunSchema = v.object({
  databaseId: v.number(),
  workflowName: v.exactOptional(v.string()),
  status: v.exactOptional(v.string()),
  conclusion: v.exactOptional(v.string()),
  createdAt: v.exactOptional(v.string()),
  url: v.exactOptional(v.string())
})
const JobSchema = v.object({ name: v.string(), databaseId: v.number(), conclusion: v.exactOptional(v.string()) })

/**
 * Die gültigen Einträge einer Liste aus fremdem JSON; ist es keine Liste, keine.
 * @template {v.GenericSchema} S
 * @param {unknown} list
 * @param {S} schema
 * @returns {v.InferOutput<S>[]}
 */
function validEntries(list, schema) {
  if (!Array.isArray(list)) return []
  return list.flatMap((entry) => {
    const parsed = v.safeParse(schema, entry)
    return parsed.success ? [parsed.output] : []
  })
}

/**
 * Die Läufe eines Commits, die zählen: je Workflow der letzte, davon die roten und die noch laufenden.
 * @param {unknown} runs `gh run list --json databaseId,workflowName,status,conclusion,createdAt`
 * @returns {RunEntry[]}
 */
export function chooseRuns(runs) {
  /** @type {Map<string, RunEntry>} */
  const latest = new Map()
  for (const run of validEntries(runs, RunSchema)) {
    const name = run.workflowName ?? ''
    const known = latest.get(name)
    if (!known || (run.createdAt ?? '') > (known.createdAt ?? '')) latest.set(name, run)
  }
  return [...latest.values()].filter((run) => run.status !== 'completed' || run.conclusion === 'failure')
}

const RED = new Set(['failure', 'cancelled', 'timed_out'])

/**
 * Ob ein Job oder Schritt rot endete: gescheitert, abgebrochen oder zu lange. Auch für scripts/lib/nachtlauf.mjs.
 * @param {unknown} conclusion
 */
export const isRed = (conclusion) => typeof conclusion === 'string' && RED.has(conclusion)

/**
 * Die roten Jobs eines Laufs. Abgebrochen zählt mit: So endet ein Job, der seine Zeit überschreitet.
 * @param {unknown} jobs
 * @returns {JobEntry[]}
 */
export function failedJobs(jobs) {
  return validEntries(jobs, JobSchema).filter((job) => isRed(job.conclusion))
}

const RunViewSchema = v.object({
  databaseId: v.number(),
  workflowName: v.exactOptional(v.string()),
  url: v.exactOptional(v.string()),
  jobs: v.fallback(v.array(v.unknown()), [])
})

/**
 * Ein Lauf aus `gh run view --json databaseId,workflowName,url,jobs`, die Jobs geprüft; sonst `undefined`.
 * @param {unknown} json
 * @returns {(RunEntry & { jobs: JobEntry[] }) | undefined}
 */
export function runView(json) {
  const parsed = v.safeParse(RunViewSchema, json)
  return parsed.success ? { ...parsed.output, jobs: validEntries(parsed.output.jobs, JobSchema) } : undefined
}

/**
 * Der Head-Commit aus `gh pr view --json headRefOid`, sonst `undefined`.
 * @param {unknown} json
 * @returns {string | undefined}
 */
export function headCommit(json) {
  const parsed = v.safeParse(v.object({ headRefOid: v.string() }), json)
  return parsed.success ? parsed.output.headRefOid : undefined
}

/** @param {string} name */
function shardOf(name) {
  const shard = /Electron \((\d+)\/\d+\)/.exec(name)
  if (shard) return shard[1]
  return /Weitere Electron-Stufen/.test(name) ? 'stages' : undefined
}

/**
 * Das Diagnose-Artefakt eines E2E-Jobs, etwa `macOS / Electron (3/3)` oder im Pull Request
 * `E2E (Linux) / Electron (3/3)` → `electron-e2e-diagnostics-…-3`; für andere Jobs keins.
 * @param {string} name
 * @returns {string | undefined}
 */
export function diagnosticsArtifact(name) {
  const shard = shardOf(name)
  const system = /macos|linux|windows/i.exec(name)?.[0]
  return shard && system ? `electron-e2e-diagnostics-${system.toLowerCase()}-${shard}` : undefined
}

/**
 * Welche Artefakte für die roten Jobs zu laden sind. Ein E2E-Job ohne erkennbares System nimmt alle
 * Diagnose-Artefakte seines Teils; die übrigen roten Jobs haben keins.
 * @param {readonly JobEntry[]} jobs
 * @param {readonly string[]} available
 * @returns {{ downloads: { job: JobEntry, artifacts: string[] }[], withoutArtifact: JobEntry[] }}
 */
export function artifactsFor(jobs, available) {
  /** @type {{ job: JobEntry, artifacts: string[] }[]} */
  const downloads = []
  /** @type {JobEntry[]} */
  const withoutArtifact = []
  for (const job of jobs) {
    const named = diagnosticsArtifact(job.name)
    const shard = shardOf(job.name)
    const artifacts =
      named && available.includes(named)
        ? [named]
        : shard
          ? available.filter((name) => name.startsWith('electron-e2e-diagnostics-') && name.endsWith(`-${shard}`))
          : []
    if (artifacts.length) downloads.push({ job, artifacts })
    else withoutArtifact.push(job)
  }
  return { downloads, withoutArtifact }
}

const MARKER = 'artifacts/e2e/'

/**
 * Ein Pfad des Runners aus dem Bericht im heruntergeladenen Artefakt: Das Artefakt ist `artifacts/e2e/`.
 * @param {unknown} ciPath
 * @param {string} root
 * @returns {string | undefined}
 */
export function localPath(ciPath, root) {
  if (typeof ciPath !== 'string') return undefined
  const normal = ciPath.replace(/\\/g, '/')
  const at = normal.lastIndexOf(MARKER)
  if (at < 0) return undefined
  return join(
    root,
    ...normal
      .slice(at + MARKER.length)
      .split('/')
      .filter(Boolean)
  )
}

const Message = v.object({ message: v.string() })
const AttachmentSchema = v.object({ name: v.string(), path: v.string() })
const AnyList = v.fallback(v.array(v.unknown()), [])
const ResultSchema = v.object({
  error: v.fallback(v.optional(Message), undefined),
  errors: AnyList,
  attachments: AnyList
})
const TestSchema = v.object({ status: v.string(), results: AnyList })
const SpecSchema = v.object({ line: v.fallback(v.optional(v.number()), undefined), tests: AnyList })

/**
 * Die Pfade der Anhänge eines Namens (`error-context`, `trace`) im heruntergeladenen Artefakt, ohne doppelte.
 * @param {readonly v.InferOutput<typeof ResultSchema>[]} results
 * @param {string} name
 * @param {string} root
 */
function attachments(results, name, root) {
  const paths = results
    .flatMap((result) => validEntries(result.attachments, AttachmentSchema))
    .filter((attachment) => attachment.name === name)
    .map((attachment) => localPath(attachment.path, root))
    .filter((path) => path !== undefined)
  return [...new Set(paths)]
}

/**
 * Die erste Meldung eines Durchgangs: `error.message`, sonst die erste aus `errors`.
 * @param {v.InferOutput<typeof ResultSchema>} result
 */
const messageOf = (result) => result.error?.message ?? validEntries(result.errors, Message)[0]?.message

/**
 * Die gescheiterten Fälle eines Berichts mit Pfaden im heruntergeladenen Artefakt `root`. Ungültige Teile des
 * Berichts fallen weg.
 * @param {unknown} report
 * @param {string} root
 * @returns {FailedCase[]}
 */
export function failedCases(report, root) {
  return specsOf(report).flatMap(({ file, title, spec: entry }) => {
    const spec = v.safeParse(SpecSchema, entry)
    if (!spec.success) return []
    return validEntries(spec.output.tests, TestSchema)
      .filter((test) => test.status === 'unexpected' || test.status === 'flaky')
      .map((test) => {
        const results = validEntries(test.results, ResultSchema)
        const failed = results.find((result) => messageOf(result) !== undefined)
        return {
          file,
          line: spec.output.line,
          title,
          message: firstLine(failed && messageOf(failed)),
          contexts: attachments(results, 'error-context', root),
          traces: attachments(results, 'trace', root)
        }
      })
  })
}

const UNFINISHED = /** @type {const} */ (['missing', 'notRun', 'skipped'])
const VerdictSchema = v.object({ missing: AnyList, notRun: AnyList, skipped: AnyList })
const CasePath = v.object({ path: v.string() })

/**
 * Die Fälle aus dem Urteil, die kein gescheiterter Fall im Bericht ist: fehlend (etwa nach einem Abbruch), nicht
 * gelaufen, übersprungen. Ungültige Einträge fallen weg.
 * @param {unknown} verdict
 * @returns {UnfinishedCase[]}
 */
export function unfinishedCases(verdict) {
  const parsed = v.safeParse(VerdictSchema, verdict)
  if (!parsed.success) return []
  return UNFINISHED.flatMap((kind) =>
    parsed.output[kind].flatMap((entry) => (v.is(CasePath, entry) ? [{ kind, path: entry.path }] : []))
  )
}

/**
 * Die einzeln mit Trace wiederholten Fälle aus der Zusammenfassung `<stufe>[-<teil>]-wiederholung.json`, mit Kontext
 * und Trace aus dem Ordner ihrer Wiederholung. Die Berichte der Wiederholung enden nicht auf `-result.json`; ihre Fälle
 * stehen nur hier, nicht doppelt bei den gescheiterten.
 * @param {unknown} summary
 * @param {string} dir der Ordner der Zusammenfassung im heruntergeladenen Artefakt
 * @param {readonly string[]} files die Dateien darunter, relativ zu `dir`
 * @returns {RepeatedSection[]}
 */
export function repeatedCases(summary, dir, files) {
  const entries = files.map((file) => ({ file, slashed: file.replace(/\\/g, '/') }))
  return readRepeats(summary).map(({ path, outcome, output }) => {
    const inside = output ? entries.filter(({ slashed }) => slashed.startsWith(`${output}/`)) : []
    /** @param {RegExp} pattern */
    const pick = (pattern) => inside.filter(({ slashed }) => pattern.test(slashed)).map(({ file }) => join(dir, file))
    return { path, outcome, contexts: pick(/(?:^|\/)error-context\.md$/), traces: pick(/(?:^|\/)trace(?:-\d+)?\.zip$/) }
  })
}

/**
 * Die Ausgabe eines Laufs: je roter Job seine Fälle, sonst der Weg zum Protokoll.
 * @param {{ run: RunEntry, jobs: JobSection[] }} section
 * @returns {string}
 */
export function formatRun({ run, jobs }) {
  const head = `Lauf ${run.databaseId} · ${run.workflowName ?? ''} · ${run.url ?? ''}`
  return [head, ...jobs.flatMap((section) => formatJob(run, section))].join('\n')
}

/**
 * Ein roter Job: seine Fälle, dazu die Fälle aus dem Urteil, die nicht liefen; ohne gescheiterten Fall der Weg zum
 * Protokoll.
 * @param {RunEntry} run
 * @param {JobSection} section
 * @returns {string[]}
 */
function formatJob(run, { job, artifacts, cases, unfinished = [], repeats = [] }) {
  const lines = [
    '',
    `Job: ${job.name}${artifacts.length ? ` (${artifacts.join(', ')})` : ''}`,
    ...cases.flatMap((entry) =>
      formatCase(
        entry,
        repeats.some((repeat) => isRepeatOf(repeat, entry))
      )
    ),
    ...unfinished.map(({ kind, path }) => `  ${UNFINISHED_LABEL[kind]}: ${path}`),
    ...(repeats.length ? ['  Einzeln mit Trace wiederholt (nur zur Diagnose):', ...repeats.flatMap(formatRepeat)] : [])
  ]
  if (cases.length) return lines
  const log = `Protokoll: gh run view ${run.databaseId} --job ${job.databaseId} --log-failed`
  if (unfinished.length) return [...lines, `  ${log}`]
  const why = artifacts.length ? 'Kein gescheiterter Fall im Bericht.' : 'Kein Diagnose-Artefakt.'
  return [...lines, `  ${why} ${log}`]
}

/** @type {Record<UnfinishedCase['kind'], string>} */
const UNFINISHED_LABEL = { missing: 'Fehlt', notRun: 'Nicht gelaufen', skipped: 'Übersprungen' }

/**
 * Ob eine Wiederholung zu einem gescheiterten Fall gehört: Ihr Pfad ist Datei › … › Titel.
 * @param {RepeatedSection} repeat @param {FailedCase} entry
 */
const isRepeatOf = ({ path }, { file, title }) => path.startsWith(`${file} › `) && path.endsWith(` › ${title}`)

/** @param {FailedCase} entry @param {boolean} repeated @returns {string[]} */
function formatCase(entry, repeated) {
  const none = repeated ? 'keiner im ersten Durchgang, siehe Wiederholung' : 'keiner'
  const traces = entry.traces.length ? `${entry.traces.join(', ')} (npx playwright show-trace <pfad>)` : none
  return [
    `  ${entry.file}${entry.line === undefined ? '' : `:${entry.line}`}`,
    `    ${entry.title}`,
    `    Meldung: ${entry.message || '(keine)'}`,
    `    Kontext: ${entry.contexts.join(', ') || 'keiner'}`,
    `    Trace: ${traces}`
  ]
}

/** @param {RepeatedSection} entry @returns {string[]} */
function formatRepeat({ path, outcome, contexts, traces }) {
  const head = `    ${OUTCOME_LABEL[outcome]}: ${path}`
  if (outcome !== 'red' && outcome !== 'not-run') return [head]
  const trace = traces.length ? `${traces.join(', ')} (npx playwright show-trace <pfad>)` : 'keiner'
  return [head, `      Kontext: ${contexts.join(', ') || 'keiner'}`, `      Trace: ${trace}`]
}

/**
 * Warum ein Aufruf von `gh` scheiterte.
 * @param {{ code?: string | undefined, status: number | null, stderr: string }} outcome
 * @returns {CiReason}
 */
export function ghFailure({ code, stderr }) {
  if (code === 'ENOENT') return 'gh-missing'
  if (/not logged in|gh auth login|authentication/i.test(stderr)) return 'not-logged-in'
  if (/HTTP 404|not found|no pull requests? found|could not (?:find|resolve)/i.test(stderr)) return 'not-found'
  return 'gh-failed'
}

/** @type {Record<CiReason, string>} */
const REASONS = {
  'missing-target': 'Aufruf: npm run ci:fehler -- <pr-nummer|lauf-id> [--repo=<besitzer>/<repo>]',
  'invalid-target': 'Ziel nicht erkannt: eine PR-Nummer, eine Lauf-ID oder ein Link auf einen von beiden.',
  'gh-missing':
    'Die GitHub-CLI `gh` fehlt. Installiere sie (https://cli.github.com) und melde dich mit `gh auth login` an.',
  'not-logged-in': '`gh` ist nicht angemeldet. Melde dich mit `gh auth login` an.',
  'not-found': 'GitHub kennt den Pull Request oder Lauf nicht (oder `gh` sieht das Repository nicht).',
  'gh-failed': '`gh` meldete einen Fehler.'
}

/**
 * @param {CiReason} reason
 * @returns {string}
 */
export function reasonText(reason) {
  return REASONS[reason]
}
