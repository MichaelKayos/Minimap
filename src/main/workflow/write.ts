/**
 * Schreibt Änderungen des Boards in die Markdown-Dateien
 * (.scratch/ai-workflow/issues/05, 06, 07, 08). Eine Änderung gilt nur für den
 * Stand, den die Oberfläche gelesen hat: Hat sich die Datei inzwischen
 * geändert, bleibt sie, wie sie ist, und die Antwort bringt den neuen Stand.
 * Neue Dateien entstehen mit `wx`, überschreiben also nie etwas.
 */
import { randomBytes } from 'node:crypto'
import { lstat, mkdir, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { Language } from '../../shared/i18n'
import { canMove, closeRefusal, isArchived, isOpenWork, nextNumber } from '../../shared/workflow/board'
import {
  addCriterion,
  appendComment,
  archiveTicket,
  editFeatureSpec,
  featureInfo,
  featureMarkdown,
  folderSlug,
  ISSUE_FILE,
  readTicket,
  removeCriterion,
  restoreTicket,
  setCriterion,
  setField,
  setStatus,
  setSunset,
  ticketLocation,
  ticketMarkdown
} from '../../shared/workflow/markdown'
import type { CreateResult, FeatureEditResult, SunsetResult, Ticket, TicketChange, TicketWriteResult, WorkflowConfig } from '../../shared/workflow/model'
import { FEATURE_SLUG, isReservedName, joinPath, pathProblem, relativePath } from '../../shared/workflow/paths'
import { bugCriteria, fileHeadings, firstTickets, sunsetNotes } from '../../shared/workflow/prompt'
import { hashOf, replaceFile } from '../explorer/canvas-file'
import { resolveEntry } from '../explorer/entries'
import { writes } from '../explorer/write-guard'
import { isInside } from '../folders'
import { readText, readWorkflow, resolveRoot } from './read'

/** So viele Dateireferenzen trägt ein Ticket höchstens. */
export const MAX_REFERENCES = 200
/** So oft sucht die App eine freie Nummer, wenn gleichzeitig jemand anlegt. */
const CREATE_TRIES = 20

const message = (error: unknown): string => (error instanceof Error ? error.message : String(error))

const queues = new Map<string, Promise<unknown>>()

/**
 * Führt `run` erst aus, wenn alles vorher für `key` Begonnene fertig ist. Alle
 * Fenster schreiben über diesen Prozess: So liegt zwischen Vergleich und
 * Ersetzen kein zweiter Schreibvorgang der App, und zwei gleichzeitig
 * angelegte Tickets bekommen verschiedene Nummern.
 */
function serially<T>(key: string, run: () => Promise<T>): Promise<T> {
  const result = (queues.get(key) ?? Promise.resolve()).then(run, run)
  const tail = result.then(() => undefined, () => undefined)
  queues.set(key, tail)
  void tail.then(() => {
    if (queues.get(key) === tail) queues.delete(key)
  })
  return result
}

/** Ein Ticket im Basisordner, als aufgelöstes Ziel in der Umgebung. */
async function ticketTarget(environmentPath: string, config: WorkflowConfig, path: string): Promise<string | undefined> {
  const relative = relativePath(path)
  if (!relative || !relative.startsWith(`${config.root}/`) || !ticketLocation(relative)) return undefined
  if (relative.split('/').length !== config.root.split('/').length + 3) return undefined
  return (await resolveEntry(environmentPath, relative))?.target
}

/**
 * Prüft eine Referenz: ein relativer Pfad, der auch nach dem Auflösen von
 * Verweisen in der Umgebung liegt. Fehlen darf die Datei.
 */
export async function checkReference(environmentPath: string, path: string): Promise<string | undefined> {
  const relative = relativePath(path)
  if (!relative) return undefined
  const parts = relative.split('/')
  const environmentReal = await realpath(environmentPath).catch(() => environmentPath)
  // Der tiefste vorhandene Teil des Pfads muss nach dem Auflösen drinnen liegen.
  for (let depth = parts.length; depth >= 0; depth--) {
    const real = await realpath(join(environmentPath, ...parts.slice(0, depth))).catch(() => undefined)
    if (real !== undefined) return isInside(environmentReal, real) ? relative : undefined
    // Ein Verweis ohne Ziel: Die Datei fehlt nur, wenn er auf etwas Fehlendes zeigt.
    if (depth === parts.length && (await lstat(join(environmentPath, ...parts)).then(() => true, () => false))) {
      return undefined
    }
  }
  return undefined
}

/**
 * Wo das gemeinte Kriterium jetzt steht: an seiner Stelle, wenn der Name noch
 * passt, sonst das erste mit diesem Namen. `undefined`, wenn es fehlt.
 */
function criterionIndex(ticket: Ticket, change: { index: number; label: string }): number | undefined {
  const label = change.label.trim()
  if (ticket.criteria[change.index]?.label === label) return change.index
  const found = ticket.criteria.findIndex((criterion) => criterion.label === label)
  return found < 0 ? undefined : found
}

/** Dazu, was die Oberfläche schicken darf: `wontfix` beim Einstellen eines Features. */
type Change = TicketChange | { kind: 'wontfix'; note: string }

type Applied = { text: string } | { refused: Extract<TicketWriteResult, { kind: 'refused' }>['reason'] }

async function applyChange(
  environmentPath: string,
  config: WorkflowConfig,
  ticket: Ticket,
  text: string,
  change: Change,
  language: Language
): Promise<Applied> {
  switch (change.kind) {
    case 'archive':
      return { text: isArchived(ticket) ? text : archiveTicket(text, ticket.statusText || ticket.status) }
    case 'restore':
      return { text: isArchived(ticket) ? restoreTicket(text, ticket.archivedFrom) : text }
    case 'wontfix':
      return { text: isOpenWork(ticket) ? appendComment(setStatus(text, 'wontfix'), change.note) : text }
    case 'stage':
      if (!canMove(ticket, change.stage, config)) return { refused: 'column' }
      return { text: setField(text, 'stage', change.stage) }
    case 'criterion': {
      const index = criterionIndex(ticket, change)
      if (index === undefined) return { refused: 'gone' }
      return { text: setCriterion(text, index, change.checked) }
    }
    case 'addCriterion':
      return { text: addCriterion(text, change.label, fileHeadings[language].criteria) }
    case 'removeCriterion': {
      const index = criterionIndex(ticket, change)
      if (index === undefined) return { refused: 'gone' }
      return { text: removeCriterion(text, index) }
    }
    case 'resolve': {
      const { tickets } = await readWorkflow(environmentPath, config.root)
      const refusal = closeRefusal(ticket, tickets.map((one) => (one.path === ticket.path ? ticket : one)))
      if (refusal) return { refused: refusal }
      return { text: setStatus(text, 'resolved') }
    }
    case 'addReference': {
      const problem = pathProblem(change.path)
      if (problem) return { refused: problem }
      const checked = await checkReference(environmentPath, change.path)
      if (checked === undefined) return { refused: 'outside' }
      if (ticket.references.includes(checked)) return { text }
      if (ticket.references.length >= MAX_REFERENCES) return { refused: 'limit' }
      return { text: setField(text, 'references', [...ticket.references, checked]) }
    }
    case 'removeReference': {
      const path = relativePath(change.path) ?? change.path
      if (!ticket.references.includes(path)) return { text }
      return { text: setField(text, 'references', ticket.references.filter((one) => one !== path)) }
    }
    case 'linkSession': {
      const sessions = [...new Set([...ticket.sessions, change.sessionId])]
      let next = setField(text, 'sessions', sessions)
      if (change.stage && change.stage !== ticket.stage && canMove(ticket, change.stage, config)) {
        next = setField(next, 'stage', change.stage)
      }
      return { text: next }
    }
  }
}

/**
 * Wendet `change` auf das Ticket an, wenn die Datei noch den Stand `hash` hat.
 * Geschrieben wird in eine Temp-Datei daneben, die dann die alte ersetzt.
 */
export async function updateTicket(
  environmentPath: string,
  config: WorkflowConfig,
  path: string,
  hash: string,
  change: TicketChange,
  language: Language
): Promise<TicketWriteResult> {
  const target = await ticketTarget(environmentPath, config, path)
  if (!target) return { kind: 'refused', reason: 'outside' }
  return serially(target, () => writeTicket(environmentPath, config, path, target, hash, change, language))
}

async function writeTicket(
  environmentPath: string,
  config: WorkflowConfig,
  path: string,
  target: string,
  hash: string,
  change: Change,
  language: Language
): Promise<TicketWriteResult> {
  const text = await readText(target)
  if (text === undefined) return { kind: 'changed' }
  const ticket = readTicket(path, text, hashOf(text))
  if (!ticket) return { kind: 'refused', reason: 'outside' }
  if (ticket.hash !== hash) return { kind: 'changed', ticket }

  const applied = await applyChange(environmentPath, config, ticket, text, change, language)
  if ('refused' in applied) return { kind: 'refused', reason: applied.refused }
  if (applied.text === text) return { kind: 'saved', ticket }

  const temp = join(dirname(target), `.${basename(target)}.minimap-${randomBytes(6).toString('hex')}.tmp`)
  writes.begin()
  try {
    await writeFile(temp, applied.text, { encoding: 'utf8', flag: 'wx' })
    // Vergleichen und Ersetzen liegen nur durch dieses Lesen getrennt.
    const current = await readText(target)
    if (current === undefined || hashOf(current) !== hash) {
      await rm(temp, { force: true })
      const changed = current === undefined ? undefined : readTicket(path, current, hashOf(current))
      return { kind: 'changed', ticket: changed }
    }
    await replaceFile(temp, target)
    return { kind: 'saved', ticket: readTicket(path, applied.text, hashOf(applied.text))! }
  } catch (error) {
    await rm(temp, { force: true }).catch(() => undefined)
    return { kind: 'failed', message: message(error) }
  } finally {
    writes.end()
  }
}

/** Der Status, mit dem ein neues Ticket im Eingang landet, und ein `stage`, falls die Zuordnung woanders hinzeigt. */
function inboxStatus(config: WorkflowConfig): { status: string; stage?: string } {
  return config.mapping['needs-triage'] === config.fallback
    ? { status: 'needs-triage' }
    : { status: 'needs-triage', stage: config.fallback }
}

/**
 * Legt ein Ticket mit der nächsten freien Nummer an. Legt jemand gleichzeitig
 * eine Datei mit demselben Namen an, nimmt die App die nächste Nummer.
 */
/** Was ein neues Ticket mitbringt. `bug`: die Angaben eines Bugs, je ein Abschnitt. */
export interface NewTicket {
  feature: string
  title: string
  type: string
  description: string
  criteria?: readonly string[] | undefined
  bug?: { actual: string; expected: string; steps: string } | undefined
}

export async function createTicket(
  environmentPath: string,
  config: WorkflowConfig,
  input: NewTicket,
  language: Language
): Promise<CreateResult> {
  if (relativePath(input.feature) !== input.feature || input.feature.includes('/') || !input.title.trim()) {
    return { kind: 'invalid', reason: 'name' }
  }
  const root = await resolveRoot(environmentPath, config.root)
  if ('problem' in root) return { kind: 'invalid', reason: 'root' }
  const featureFolder = await resolveEntry(environmentPath, joinPath(config.root, input.feature))
  if (!featureFolder?.target) return { kind: 'invalid', reason: 'root' }
  // Ein eingestelltes Feature bekommt keine neue Arbeit.
  if (featureInfo(input.feature, await readText(join(featureFolder.target, 'spec.md'))).sunset) return { kind: 'invalid', reason: 'sunset' }
  const issues = join(featureFolder.target, 'issues')
  const created: string[] = []
  try {
    await mkdir(issues)
    created.push(joinPath(config.root, input.feature, 'issues'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') return { kind: 'failed', message: message(error), created }
  }
  return serially(issues, () => writeNewTicket(config, input, issues, created, language))
}

async function writeNewTicket(
  config: WorkflowConfig,
  input: NewTicket,
  issues: string,
  created: string[],
  language: Language
): Promise<CreateResult> {
  const slug = folderSlug(input.title) || 'ticket'
  const { status, stage } = inboxStatus(config)
  for (let attempt = 0; attempt < CREATE_TRIES; attempt++) {
    let names: string[]
    try {
      names = await readdir(issues)
    } catch (error) {
      return { kind: 'failed', message: message(error), created }
    }
    const number = nextNumber(names.map((name) => ISSUE_FILE.exec(name)?.[1] ?? '0'))
    const name = `${number}-${slug}.md`
    const headings = fileHeadings[language]
    const bug = input.bug
    let text = ticketMarkdown({
      number, title: input.title, type: input.type, description: input.description, status,
      criteriaHeading: headings.criteria,
      // Das Kriterium zu den Schritten nur, wenn es Schritte gibt.
      criteria: input.criteria ?? (bug ? bugCriteria[language].slice(0, bug.steps.trim() ? 2 : 1) : undefined),
      sections: bug && [
        { heading: headings.actual, body: bug.actual },
        { heading: headings.expected, body: bug.expected },
        { heading: headings.steps, body: bug.steps }
      ]
    })
    if (stage) text = setField(text, 'stage', stage)
    writes.begin()
    try {
      await writeFile(join(issues, name), text, { encoding: 'utf8', flag: 'wx' })
      return { kind: 'created', path: joinPath(config.root, input.feature, 'issues', name) }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') return { kind: 'failed', message: message(error), created }
    } finally {
      writes.end()
    }
  }
  return { kind: 'failed', message: 'EEXIST', created }
}

/**
 * Mit `featureSession` bekommt ein neues Feature das Ticket „Erstes Konzept“,
 * an dem die Session zum Feature hängt. Nur in einen leeren `issues/`-Ordner:
 * Beim Ergänzen eines Teilzustands entsteht kein zweites. Scheitert es, bleibt
 * das Feature trotzdem angelegt.
 */
async function firstTicket(
  environmentPath: string,
  config: WorkflowConfig,
  feature: string,
  issues: string,
  language: Language
): Promise<string | undefined> {
  if (!config.featureSession) return undefined
  const names = await readdir(issues).catch(() => undefined)
  if (!names || names.some((name) => ISSUE_FILE.test(name))) return undefined
  const text = firstTickets[language]
  const result = await createTicket(environmentPath, config, { feature, type: 'grilling', ...text }, language)
  return result.kind === 'created' ? result.path : undefined
}

/**
 * Legt im Basisordner einen Feature-Ordner mit `spec.md` und `issues/` an.
 * Fehlt der Basisordner, entsteht er. Ein vorhandener Ordner bleibt
 * unangetastet, außer mit `complete`: Dann ergänzt die App nur, was fehlt, und
 * überschreibt nichts (der Weg aus einem Teilzustand).
 */
export async function createFeature(
  environmentPath: string,
  config: WorkflowConfig,
  input: { slug: string; title: string; description: string; complete?: boolean | undefined },
  language: Language
): Promise<CreateResult> {
  if (!FEATURE_SLUG.test(input.slug) || !input.title.trim()) return { kind: 'invalid', reason: 'name' }
  if (isReservedName(input.slug)) return { kind: 'invalid', reason: 'reserved' }
  const folder = joinPath(config.root, input.slug)
  const created: string[] = []

  let root = await resolveRoot(environmentPath, config.root)
  if ('problem' in root && root.problem === 'missing') {
    // Erst prüfen, wohin der vorhandene Teil des Pfads zeigt: Nichts entsteht außerhalb.
    if ((await checkReference(environmentPath, config.root)) === undefined) return { kind: 'invalid', reason: 'root' }
    const full = join(environmentPath, ...config.root.split('/'))
    try {
      await mkdir(full, { recursive: true })
      created.push(config.root)
    } catch (error) {
      return { kind: 'failed', message: message(error), created }
    }
    root = await resolveRoot(environmentPath, config.root)
  }
  if ('problem' in root) return { kind: 'invalid', reason: 'root' }

  const target = join(root.path, input.slug)
  try {
    // Auch unter macOS und Windows, die Groß- und Kleinschreibung nicht trennen.
    const taken = (await readdir(root.path)).some((name) => name.toLowerCase() === input.slug)
    if (taken && !input.complete) return { kind: 'exists', path: folder }
    if (!taken) {
      await mkdir(target)
      created.push(folder)
    } else if (!(await resolveEntry(environmentPath, folder))?.target) {
      return { kind: 'exists', path: folder }
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return { kind: 'exists', path: folder }
    return { kind: 'failed', message: message(error), created }
  }

  writes.begin()
  try {
    const spec = featureMarkdown(input.title.trim(), input.description.trim(), fileHeadings[language].tickets)
    try {
      await writeFile(join(target, 'spec.md'), spec, { encoding: 'utf8', flag: 'wx' })
      created.push(joinPath(folder, 'spec.md'))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST' || !input.complete) throw error
    }
    try {
      await mkdir(join(target, 'issues'))
      created.push(joinPath(folder, 'issues'))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    }
    return { kind: 'created', path: folder, ticket: await firstTicket(environmentPath, config, input.slug, join(target, 'issues'), language) }
  } catch (error) {
    return { kind: 'failed', message: message(error), created }
  } finally {
    writes.end()
  }
}

/** So oft versucht „Feature einstellen“ ein Ticket, das sich gerade ändert. */
const SUNSET_TRIES = 3

/**
 * Stellt ein Feature ein (`reason` gesetzt, auch leer) oder belebt es wieder
 * (`undefined`). Beim Einstellen werden zuerst die offenen Tickets `wontfix`,
 * jedes mit einem Vermerk; erst dann bekommt `spec.md` den Status. So bleibt
 * ein Feature nach einem Fehler aktiv, und ein zweiter Versuch macht weiter.
 */
export async function setFeatureSunset(
  environmentPath: string,
  config: WorkflowConfig,
  input: { feature: string; reason?: string | undefined },
  language: Language
): Promise<SunsetResult> {
  if (relativePath(input.feature) !== input.feature || input.feature.includes('/')) return { kind: 'refused', reason: 'outside' }
  const { features, tickets } = await readWorkflow(environmentPath, config.root)
  const feature = features.find(({ id }) => id === input.feature)
  if (!feature) return { kind: 'refused', reason: 'gone' }
  const folder = (await resolveEntry(environmentPath, feature.path))?.target
  if (!folder) return { kind: 'refused', reason: 'outside' }

  let done = 0
  if (input.reason !== undefined) {
    const date = new Date().toISOString().slice(0, 10)
    for (const ticket of tickets.filter((one) => one.feature === feature.id && isOpenWork(one))) {
      const note = sunsetNotes[language](date, ticket.status, input.reason.replace(/\s+/g, ' ').trim())
      const result = await wontfix(environmentPath, config, ticket.path, note, language)
      if (result.kind === 'failed') return { kind: 'failed', message: result.message, tickets: done }
      if (result.kind === 'saved') done++
    }
  }

  const spec = join(folder, 'spec.md')
  return serially(spec, async () => {
    const current = await readText(spec)
    const text = current ?? featureMarkdown(feature.title, feature.description, fileHeadings[language].tickets)
    const next = setSunset(text, input.reason)
    if (next === current) return { kind: 'saved', tickets: done }
    const temp = join(folder, `.spec.md.minimap-${randomBytes(6).toString('hex')}.tmp`)
    writes.begin()
    try {
      if (current === undefined) {
        await writeFile(spec, next, { encoding: 'utf8', flag: 'wx' })
      } else {
        await writeFile(temp, next, { encoding: 'utf8', flag: 'wx' })
        await replaceFile(temp, spec)
      }
      return { kind: 'saved', tickets: done }
    } catch (error) {
      await rm(temp, { force: true }).catch(() => undefined)
      return { kind: 'failed', message: message(error), tickets: done }
    } finally {
      writes.end()
    }
  })
}

/** Setzt ein Ticket auf `wontfix`. Ändert es sich gerade, mit dem neuen Stand noch einmal. */
async function wontfix(
  environmentPath: string,
  config: WorkflowConfig,
  path: string,
  note: string,
  language: Language
): Promise<{ kind: 'saved' | 'skipped' } | { kind: 'failed'; message: string }> {
  const target = await ticketTarget(environmentPath, config, path)
  if (!target) return { kind: 'skipped' }
  for (let attempt = 0; attempt < SUNSET_TRIES; attempt++) {
    const text = await readText(target)
    if (text === undefined) return { kind: 'skipped' }
    const result = await serially(target, () =>
      writeTicket(environmentPath, config, path, target, hashOf(text), { kind: 'wontfix', note }, language))
    if (result.kind === 'saved') return { kind: result.ticket.status === 'wontfix' ? 'saved' : 'skipped' }
    if (result.kind === 'failed') return result
    if (result.kind === 'refused') return { kind: 'skipped' }
  }
  return { kind: 'failed', message: path }
}

/**
 * „Feature bearbeiten“: Name und Beschreibung in `spec.md`, wenn sie noch den
 * Stand `hash` hat (leer: Es gab keine). Der Ordner bleibt, wie er ist.
 */
export async function editFeature(
  environmentPath: string,
  config: WorkflowConfig,
  input: { feature: string; hash: string; title: string; description: string },
  language: Language
): Promise<FeatureEditResult> {
  if (relativePath(input.feature) !== input.feature || input.feature.includes('/') || !input.title.trim()) {
    return { kind: 'refused', reason: 'outside' }
  }
  const { features } = await readWorkflow(environmentPath, config.root)
  const feature = features.find(({ id }) => id === input.feature)
  if (!feature) return { kind: 'refused', reason: 'gone' }
  const folder = (await resolveEntry(environmentPath, feature.path))?.target
  if (!folder) return { kind: 'refused', reason: 'outside' }
  const spec = join(folder, 'spec.md')
  return serially(spec, async () => {
    const current = await readText(spec)
    if ((current === undefined ? '' : hashOf(current)) !== input.hash) return { kind: 'changed' }
    const before = { title: feature.title }
    const after = { title: input.title, description: input.description }
    const next = current === undefined
      ? featureMarkdown(after.title, after.description.trim(), fileHeadings[language].tickets)
      : editFeatureSpec(current, before, after)
    if (next === current) return { kind: 'saved' }
    const temp = join(folder, `.spec.md.minimap-${randomBytes(6).toString('hex')}.tmp`)
    writes.begin()
    try {
      if (current === undefined) {
        await writeFile(spec, next, { encoding: 'utf8', flag: 'wx' })
        return { kind: 'saved' }
      }
      await writeFile(temp, next, { encoding: 'utf8', flag: 'wx' })
      // Vergleichen und Ersetzen liegen nur durch dieses Lesen getrennt.
      const again = await readText(spec)
      if (again === undefined || hashOf(again) !== input.hash) {
        await rm(temp, { force: true })
        return { kind: 'changed' }
      }
      await replaceFile(temp, spec)
      return { kind: 'saved' }
    } catch (error) {
      await rm(temp, { force: true }).catch(() => undefined)
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') return { kind: 'changed' }
      return { kind: 'failed', message: message(error) }
    } finally {
      writes.end()
    }
  })
}
