// Roter Nachtlauf als GitHub-Issue (testarchitektur/66): liest aus den Berichten eines gescheiterten geplanten Laufs auf
// `main` (Electron E2E, Flake-Lauf) die gescheiterten Fälle, bildet je Fall einen stabilen Schlüssel und
// plant, welches Issue neu entsteht und welches einen Kommentar bekommt. Den Zugriff auf GitHub macht
// scripts/nachtlauf/melden.mjs; `npm run nachtlauf:tickets` übernimmt die Issues als Ticket (nachtlauf-tickets.mjs).
import { createHash } from 'node:crypto'
import * as v from 'valibot'
import { diagnosticsArtifact, isRed, parseJson } from './ci-failures.mjs'
import { alwaysFails, firstLine, outcomesOf } from './flakes.mjs'

/** Das Label der Issues; `npm run nachtlauf:tickets` liest nur Issues mit ihm. */
export const LABEL = 'nachtlauf'
const MARKER = /<!-- nachtlauf:([0-9a-f]{12}) -->/
const MAX_TITLE = 200

/**
 * @typedef {{ key: string, label: string, short: string, workflow: string, system: string, detail: string, message: string, intervention?: boolean }} Finding
 * Ein gescheiterter Fall: `key` aus Datei und Titelpfad (bei einem Job ohne Fall aus Workflow und Job), `label`
 * die lesbare Form, `short` die kurze für den Titel des Issues (Dateiname und eigener Titel), `detail` etwa Stufe,
 * Projekt oder „scheitert immer (5 von 5)“; `intervention`: kein roter Fall, sondern gehäufte Eingriffe des Gerüsts
 * (nachtlauf-eingriffe.mjs).
 * @typedef {{ id: string, attempt: string, url: string, workflow: string, date: string }} RunInfo
 * @typedef {{ number: number, body: string, comments: readonly { body: string }[] }} OpenIssue
 * @typedef {{ action: 'create', key: string, title: string, body: string }
 *   | { action: 'comment', key: string, number: number, body: string }} IssueAction
 * @typedef {{ name: string, conclusion: string | null, steps?: readonly { name: string, conclusion: string | null }[] }} Job
 */

/** @param {unknown} path */
const slashes = (path) => String(path ?? '').replace(/\\/g, '/')
/** Eine Liste aus fremdem JSON; ist sie keine, gilt sie als leer. Die Einträge prüft, wer sie liest. */
const AnyList = v.fallback(v.array(v.unknown()), [])
/** @param {string} text */
const oneLine = (text) => firstLine(text).replace(/\s+/g, ' ')
/** @param {string} text */
const flat = (text) => text.replace(/\s+/g, ' ').trim()

/**
 * Der stabile Schlüssel eines Falls: die ersten 12 Stellen von SHA-256 über Datei (mit `/`) und Titelpfad. System,
 * Projekt und Stufe gehören nicht dazu: Derselbe Fall unter macOS und Windows ist ein Issue.
 * @param {string} file
 * @param {string} title
 */
export function caseKey(file, title) {
  return createHash('sha256')
    .update(`${slashes(file)} › ${title}`)
    .digest('hex')
    .slice(0, 12)
}

/**
 * Das System aus einem Namen wie `electron-e2e-diagnostics-macos-3`, `flakes-linux` oder `macOS / Electron (3/3)`.
 * @param {string} name
 * @returns {string}
 */
export function systemOf(name) {
  const match = /linux|windows|mac\s?os/i.exec(name)
  if (!match) return ''
  const word = match[0].toLowerCase()
  if (word === 'linux') return 'Linux'
  return word === 'windows' ? 'Windows' : 'macOS'
}

/**
 * Die Stufe aus dem Namen eines Berichts (`fake-3-result.json`, `real-verdict.json`), sonst leer.
 * @param {string} name
 */
export const stageOf = (name) => /^([a-z]+)(?:-\d+)?-(?:result|verdict)\.json$/.exec(name)?.[1] ?? ''

/**
 * Ein Fall aus Datei und Titelpfad.
 * @param {{ file: string, title: string, workflow: string, system: string, detail: string, message: string }} found
 * @returns {Finding}
 */
function caseFinding({ file, title, workflow, system, detail, message }) {
  const path = slashes(file)
  const short = `${path.split('/').at(-1)} › ${title.split(' › ').at(-1)}`
  return { key: caseKey(file, title), label: `${path} › ${title}`, short, workflow, system, detail, message }
}

/** @param {string} detail @param {string} name */
const withProject = (detail, name) => [detail, name && `Projekt ${name}`].filter(Boolean).join(', ')

const VerdictSchema = v.object({ failed: AnyList, skipped: AnyList })
const VerdictCase = v.object({ file: v.string(), title: v.optional(v.string()), path: v.optional(v.string()) })

/**
 * Der Titelpfad eines Falls aus dem Urteil (scripts/lib/e2e-expected.mjs): `path` ohne die Datei vorn, sonst
 * `title`; ohne beides `undefined`.
 * @param {v.InferOutput<typeof VerdictCase>} entry
 */
const verdictTitle = ({ file, title, path }) => (path?.startsWith(`${file} › `) ? path.slice(file.length + 3) : title)

/**
 * Die gescheiterten Fälle eines E2E-Teils: aus dem Urteil (`-verdict.json`, testarchitektur/69) die gescheiterten und die
 * übersprungenen Fälle, ohne gültiges Urteil aus dem Bericht (`-result.json`). Die erste Meldung kommt aus dem
 * Bericht. Ungültige Einträge des Urteils fallen weg; fehlende oder nicht gelaufene Fälle (Abbruch) nennt der rote
 * Job (`findingsFromJobs`).
 * @param {{ result?: unknown, verdict?: unknown }} reports
 * @param {{ workflow: string, system: string, stage: string }} meta
 * @returns {Finding[]}
 */
export function findingsFromE2E({ result, verdict }, { workflow, system, stage }) {
  const outcomes = outcomesOf(result).filter((one) => one.failed)
  const detail = stage ? `Stufe ${stage}` : ''
  const parsed = v.safeParse(VerdictSchema, verdict)
  if (!parsed.success)
    return outcomes.map((one) =>
      caseFinding({ ...one, workflow, system, detail: withProject(detail, one.project), message: one.error })
    )
  const messageOf = (/** @type {string} */ file, /** @type {string} */ title) =>
    outcomes.find((one) => one.file === slashes(file) && one.title === title)?.error ?? ''
  const failed = parsed.output.failed.map((entry) => ({ entry, note: '' }))
  const skipped = parsed.output.skipped.map((entry) => ({ entry, note: 'übersprungen (test.skip)' }))
  return [...failed, ...skipped].flatMap(({ entry, note }) => {
    if (!v.is(VerdictCase, entry)) return []
    const title = verdictTitle(entry)
    if (title === undefined) return []
    const message = note || messageOf(entry.file, title)
    return [caseFinding({ file: entry.file, title, workflow, system, detail, message })]
  })
}

const FlakeList = v.object({ system: v.fallback(v.string(), ''), tests: AnyList })
const FlakeEntry = v.object({
  file: v.string(),
  title: v.string(),
  group: v.string(),
  project: v.fallback(v.string(), ''),
  runs: v.number(),
  failures: v.number(),
  firstError: v.fallback(v.string(), '')
})

/**
 * Die gescheiterten Fälle einer Flake-Liste (`flakes-<system>.json`, scripts/measure/flakes.mjs): „scheitert immer“,
 * wenn jeder Durchgang rot war, sonst „wackelt“. Ungültige Einträge fallen weg.
 * @param {unknown} list
 * @param {string} workflow
 * @returns {Finding[]}
 */
export function findingsFromFlakes(list, workflow) {
  const parsed = v.safeParse(FlakeList, list)
  if (!parsed.success) return []
  const system = systemOf(parsed.output.system)
  return parsed.output.tests.flatMap((raw) => {
    const read = v.safeParse(FlakeEntry, raw)
    if (!read.success || read.output.failures <= 0) return []
    const { file, title, group, project, runs, failures, firstError } = read.output
    const kind = alwaysFails(read.output) ? 'scheitert immer' : 'wackelt'
    const detail = withProject(`Gruppe ${group}, ${kind} (${failures} von ${runs})`, project)
    return [caseFinding({ file, title, workflow, system, detail, message: firstError })]
  })
}

/**
 * Die Fälle aus den Berichten eines Laufs, wie `gh run download` sie anlegt (je Artefakt ein Ordner): je E2E-Teil
 * (`fake-3`) Bericht und Urteil zusammen, das System aus dem Namen des Artefakts, dazu die Flake-Listen.
 * `covered` nennt die Artefakte, deren Berichte Fälle haben: Deren roter Job ist kein eigener Fall.
 * @param {readonly { path: string, data: unknown }[]} reports `path` relativ zum Ordner der Artefakte, mit `/`
 * @param {string} workflow
 * @returns {{ findings: Finding[], covered: Set<string> }}
 */
export function findingsFromReports(reports, workflow) {
  /** @type {Map<string, { artifact: string, stage: string, result?: unknown, verdict?: unknown }>} */
  const parts = new Map()
  /** @type {{ artifact: string, found: Finding[] }[]} */
  const found = []
  for (const { path, data } of reports) {
    const name = path.split('/').at(-1) ?? ''
    const artifact = path.includes('/') ? (path.split('/')[0] ?? '') : ''
    const stage = stageOf(name)
    if (stage) {
      const id = path.replace(/-(?:result|verdict)\.json$/, '')
      const part = parts.get(id) ?? { artifact, stage }
      part[name.endsWith('-verdict.json') ? 'verdict' : 'result'] = data
      parts.set(id, part)
    } else if (/^flakes-[a-z]+\.json$/.test(name)) found.push({ artifact, found: findingsFromFlakes(data, workflow) })
  }
  for (const { artifact, stage, result, verdict } of parts.values())
    found.push({
      artifact,
      found: findingsFromE2E({ result, verdict }, { workflow, system: systemOf(artifact), stage })
    })
  return {
    findings: found.flatMap((one) => one.found),
    covered: new Set(found.filter((one) => one.found.length).map((one) => one.artifact))
  }
}

/**
 * Das Artefakt mit den Berichten eines E2E- oder Flake-Jobs (`Flakes (linux)` → `flakes-linux`), sonst `undefined`.
 * @param {string} name
 */
function jobArtifact(name) {
  const flakes = /^Flakes \((linux|windows|macos)\)/i.exec(name)?.[1]
  return flakes ? `flakes-${flakes.toLowerCase()}` : diagnosticsArtifact(name)
}

/**
 * Der Jobname ohne Teilnummer: `Linux / Electron (2/3)` → `Linux / Electron`, `Unit-Tests (Linux, 2/3)` →
 * `Unit-Tests (Linux)`.
 * @param {string} name
 */
const withoutPart = (name) => name.replace(/\s*\(\d+\/\d+\)/, '').replace(/,\s*\d+\/\d+\)/, ')')

/** Der Sammeljob aus checks.yml, bereit und im Entwurf: Er ist rot, weil ein anderer Job rot ist. */
const GATES = new Set(['CI grün', 'Entwurf grün'])

/** @param {Job} job */
const countsAsFailure = (job) => isRed(job.conclusion) && !GATES.has(job.name) && (job.steps ?? []).length > 0

/**
 * Rote Jobs (gescheitert, abgebrochen, zu lange), für die kein Bericht einen Fall nennt: ein Fall je Workflow und
 * Job; die Teilnummer (`(2/3)`, `, 2/3)`) zählt nicht zum Schlüssel. Das Tor zählt nicht, ebenso ein Job
 * ohne Schritte (kein Runner; nachstarten.yml startet ihn neu). Ein E2E- oder Flake-Job zählt nur, wenn sein eigenes
 * Artefakt keinen Fall nennt: Hat Teil 1 einen Fall und brach Teil 2 ab, meldet Teil 2 sich als Job.
 * @param {readonly Job[]} jobs
 * @param {string} workflow
 * @param {ReadonlySet<string>} covered Artefakte mit Fällen aus den Berichten (`findingsFromReports`)
 * @returns {Finding[]}
 */
export function findingsFromJobs(jobs, workflow, covered) {
  return jobs
    .filter((job) => countsAsFailure(job) && !covered.has(jobArtifact(job.name) ?? ''))
    .map((job) => {
      const name = withoutPart(job.name)
      const step = (job.steps ?? []).find((one) => isRed(one.conclusion))?.name
      return {
        key: caseKey(workflow, name),
        label: `${workflow} › ${name}`,
        short: `${workflow} › ${name}`,
        workflow,
        system: systemOf(job.name),
        detail: `Job „${job.name}“`,
        message: step ? `Schritt „${step}“ scheiterte` : 'Job scheiterte'
      }
    })
}

/**
 * Eine Zeile je Fall und Lauf, wie sie im Issue unter „Läufe“ und in Kommentaren steht.
 * @param {Finding} finding
 * @param {RunInfo} run
 */
function runLine(finding, run) {
  const where = [finding.system, finding.detail].filter(Boolean).join(', ') || run.workflow
  const message = oneLine(finding.message)
  return `- ${run.date}, ${where}, [Lauf ${run.id}, Versuch ${run.attempt}](${run.url})${message ? `: ${message}` : ''}`
}

/** @param {RunInfo} run */
const runMarker = (run) => `<!-- nachtlauf-lauf:${run.id}/${run.attempt} -->`

/**
 * Der Titel des Issues: lesbar, ohne Schlüssel (der steht unsichtbar im Text).
 * @param {Finding} finding
 */
export function issueTitle(finding) {
  const title = `${finding.intervention ? 'Nachtlauf, Eingriff des Gerüsts' : 'Nachtlauf rot'}: ${flat(finding.short)}`
  return title.length > MAX_TITLE ? `${title.slice(0, MAX_TITLE - 1)}…` : title
}

/**
 * Der Satz unter „Was passiert“, eine Zeile; er wird die Zeile `**What to build:**` des Tickets.
 * @param {readonly Finding[]} findings derselbe Schlüssel, ein Eintrag je System oder Projekt
 */
function whatHappens(findings) {
  const [first] = findings
  if (!first) return ''
  const systems = [...new Set(findings.map((one) => one.system).filter(Boolean))].join(', ')
  const message = oneLine(findings.find((one) => one.message)?.message ?? '')
  const where = [first.workflow, systems].filter(Boolean).join(', ')
  const verb = first.intervention ? 'griff das Gerüst mehrfach ein:' : 'scheitert'
  return `Im Nachtlauf (${where}) ${verb} ${flat(first.label)}${message ? `: ${message}` : '.'}`
}

/**
 * Der Text eines neuen Issues: Schlüssel und Lauf als HTML-Kommentar, „Was passiert“ und die Zeilen des Laufs.
 * @param {readonly Finding[]} findings
 * @param {RunInfo} run
 */
export function issueBody(findings, run) {
  return [
    `<!-- nachtlauf:${findings[0]?.key ?? ''} -->`,
    runMarker(run),
    '## Was passiert',
    '',
    whatHappens(findings),
    '',
    '## Läufe',
    '',
    ...findings.map((one) => runLine(one, run)),
    '',
    'Weitere rote Läufe ergänzen dieses Issue als Kommentar. `npm run nachtlauf:tickets` übernimmt es als Ticket nach `.scratch/testarchitektur/issues/`.',
    ''
  ].join('\n')
}

/**
 * Der Kommentar für einen weiteren roten Lauf.
 * @param {readonly Finding[]} findings
 * @param {RunInfo} run
 */
export function commentBody(findings, run) {
  return [runMarker(run), ...findings.map((one) => runLine(one, run)), ''].join('\n')
}

/**
 * Der Schlüssel eines Issues aus seinem Text, sonst `undefined`.
 * @param {string} body
 */
export const issueKey = (body) => MARKER.exec(body)?.[1]

/**
 * Fasst die Fälle nach Schlüssel zusammen; gleiche Zeilen (etwa zwei Teile mit demselben Fall) nur einmal.
 * @param {readonly Finding[]} findings
 * @returns {Map<string, Finding[]>}
 */
function groupFindings(findings) {
  /** @type {Map<string, Finding[]>} */
  const groups = new Map()
  for (const finding of findings) {
    const group = groups.get(finding.key) ?? []
    if (!group.some((one) => one.system === finding.system && one.detail === finding.detail)) group.push(finding)
    groups.set(finding.key, group)
  }
  return groups
}

/**
 * Ob ein Issue den Lauf schon nennt (ein zweiter Bericht desselben Versuchs).
 * @param {OpenIssue} issue
 * @param {RunInfo} run
 */
const mentions = (issue, run) =>
  [issue.body, ...issue.comments.map((one) => one.body)].some((text) => text.includes(runMarker(run)))

/**
 * Ab so vielen neuen Fällen mit derselben Meldung in einem Lauf gibt es ein Issue für alle statt eines je Fall
 * (testarchitektur/86): Am 2026-12-19 scheiterten 115 Fälle mit „electron.launch: Process failed to launch!“, weil
 * ein hängendes Ende die Sperre aufs Profil hielt; jeder bekam ein eigenes Issue.
 */
export const GROUP_MIN = 5

/**
 * Die Meldung ohne Zahlen, eine Zeile: Sie fasst Fälle derselben Ursache zusammen, etwa Zeitüberschreitungen mit
 * verschiedenen Grenzen. Ohne Meldung leer.
 * @param {string} message
 */
export const messageSignature = (message) => flat(oneLine(message).replace(/\d+/g, 'N'))

/**
 * Der Text eines Issues für viele Fälle derselben Meldung: dieselben Abschnitte wie bei einem Fall, dazu „Fälle“.
 * @param {string} key
 * @param {readonly Finding[][]} groups je Fall die Zeilen
 * @param {RunInfo} run
 */
function groupedBody(key, groups, run) {
  const all = groups.flat()
  const systems = [...new Set(all.map((one) => one.system).filter(Boolean))].join(', ')
  const workflows = [...new Set(all.map((one) => one.workflow))].join(', ')
  const message = oneLine(all.find((one) => one.message)?.message ?? '')
  return [
    `<!-- nachtlauf:${key} -->`,
    runMarker(run),
    '## Was passiert',
    '',
    `Im Nachtlauf (${[workflows, systems].filter(Boolean).join(', ')}) scheitern ${groups.length} Fälle mit derselben Meldung: ${message} Meist ein Folgefehler: Die Ursache liegt im ersten roten Fall oder Job davor.`,
    '',
    '## Fälle',
    '',
    ...groups.map((group) => `- ${flat(group[0]?.label ?? '')}`),
    '',
    '## Läufe',
    '',
    ...all.map((one) => runLine(one, run)),
    '',
    'Weitere rote Läufe ergänzen dieses Issue als Kommentar. `npm run nachtlauf:tickets` übernimmt es als Ticket nach `.scratch/testarchitektur/issues/`.',
    ''
  ].join('\n')
}

/**
 * Der Kommentar für einen weiteren Lauf an einem Issue für viele Fälle: je Fall eine Zeile.
 * @param {readonly Finding[][]} groups
 * @param {RunInfo} run
 */
const groupedComment = (groups, run) =>
  [
    runMarker(run),
    `${groups.length} Fälle:`,
    ...groups.map(
      (group) => `- ${flat(group[0]?.label ?? '')}: ${runLine(/** @type {Finding} */ (group[0]), run).slice(2)}`
    ),
    ''
  ].join('\n')

/**
 * Teilt die Fälle ohne offenes Issue nach ihrer Meldung: ab `GROUP_MIN` Fällen gleicher Meldung ein Bündel, sonst
 * einzeln.
 * @param {readonly Finding[][]} groups
 */
function bundle(groups) {
  /** @type {Map<string, Finding[][]>} */
  const bySignature = new Map()
  for (const group of groups) {
    const signature = messageSignature(group.find((one) => one.message)?.message ?? '')
    if (!signature) continue
    bySignature.set(signature, [...(bySignature.get(signature) ?? []), group])
  }
  const bundles = [...bySignature].filter(([, list]) => list.length >= GROUP_MIN)
  const bundled = new Set(bundles.flatMap(([, list]) => list))
  return { bundles, single: groups.filter((group) => !bundled.has(group)) }
}

/**
 * Plant je Schlüssel höchstens ein offenes Issue: ein neues, wenn keines offen ist, sonst einen Kommentar. Nennt
 * das Issue den Lauf schon, ändert sich nichts. Viele neue Fälle mit derselben Meldung bekommen zusammen ein Issue,
 * dessen Schlüssel aus der Meldung kommt; ein weiterer Lauf mit derselben Meldung ergänzt es.
 * @param {readonly Finding[]} findings
 * @param {readonly OpenIssue[]} open offene Issues mit dem Label
 * @param {RunInfo} run
 * @returns {IssueAction[]}
 */
export function planIssues(findings, open, run) {
  /** @type {IssueAction[]} */
  const actions = []
  const openFor = (/** @type {string} */ key) => open.find((one) => issueKey(one.body) === key)
  /** @type {Finding[][]} */
  const fresh = []
  for (const [key, group] of groupFindings(findings)) {
    const issue = openFor(key)
    if (!issue) fresh.push(group)
    else if (!mentions(issue, run))
      actions.push({ action: 'comment', key, number: issue.number, body: commentBody(group, run) })
  }
  const { bundles, single } = bundle(fresh)
  for (const [signature, groups] of bundles) {
    const key = caseKey('nachtlauf-meldung', signature)
    const issue = openFor(key)
    if (issue && mentions(issue, run)) continue
    if (issue) actions.push({ action: 'comment', key, number: issue.number, body: groupedComment(groups, run) })
    else {
      const title = `Nachtlauf rot: ${groups.length} Fälle mit „${signature}“`
      actions.push({
        action: 'create',
        key,
        title: title.length > MAX_TITLE ? `${title.slice(0, MAX_TITLE - 2)}…“` : title,
        body: groupedBody(key, groups, run)
      })
    }
  }
  for (const group of single) {
    const first = /** @type {Finding} */ (group[0])
    actions.push({ action: 'create', key: first.key, title: issueTitle(first), body: issueBody(group, run) })
  }
  return actions
}

const RunSchema = v.object({
  name: v.string(),
  run_attempt: v.fallback(v.number(), 1),
  html_url: v.string(),
  created_at: v.string()
})

/**
 * Der Lauf aus `gh api repos/<repo>/actions/runs/<id>`; ohne `requested` gilt sein letzter Versuch. Eine
 * unbrauchbare Antwort ergibt `undefined`.
 * @param {unknown} json
 * @param {string} id
 * @param {string | undefined} requested
 * @returns {RunInfo | undefined}
 */
export function runInfoFrom(json, id, requested) {
  const parsed = v.safeParse(RunSchema, json)
  if (!parsed.success) return undefined
  const { name, run_attempt: attempt, html_url: url, created_at: created } = parsed.output
  return { id, attempt: requested ?? String(attempt), url, workflow: name, date: created.slice(0, 10) }
}

/**
 * Je Zeile ein JSON-Wert (`gh api --jq`), geprüft am Schema; unlesbare und ungültige Zeilen fallen weg. Auch für
 * scripts/lib/nachtlauf-tickets.mjs.
 * @template {v.GenericSchema} S
 * @param {string} text
 * @param {S} schema
 * @returns {v.InferOutput<S>[]}
 */
export function jsonLines(text, schema) {
  return text.split('\n').flatMap((line) => {
    const parsed = v.safeParse(schema, parseJson(line))
    return parsed.success ? [parsed.output] : []
  })
}

const Conclusion = v.fallback(v.nullable(v.string()), null)
const JobSchema = v.object({
  name: v.string(),
  conclusion: Conclusion,
  steps: v.fallback(v.array(v.object({ name: v.fallback(v.string(), ''), conclusion: Conclusion })), [])
})

/**
 * Die Jobs eines Versuchs, je Zeile `{name, conclusion, steps}`.
 * @param {string} text
 * @returns {Job[]}
 */
export const jobsFrom = (text) => jsonLines(text, JobSchema)

const IssueLine = v.object({ number: v.number(), body: v.fallback(v.string(), '') })

/**
 * Offene Issues, je Zeile `{number, body}`; ein Issue ohne Text hat `body: null`.
 * @param {string} text
 * @returns {{ number: number, body: string }[]}
 */
export const openIssuesFrom = (text) => jsonLines(text, IssueLine)

/**
 * Kommentare eines Issues, je Zeile `{body}`.
 * @param {string} text
 * @returns {{ body: string }[]}
 */
export const commentsFrom = (text) => jsonLines(text, v.object({ body: v.fallback(v.string(), '') }))
