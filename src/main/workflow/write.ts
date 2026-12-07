/**
 * Schreibt Änderungen des Boards in die Markdown-Dateien
 * (.scratch/workflow-board/issues/05, 06, 07, 08). Eine Änderung gilt nur für den
 * Stand, den die Oberfläche gelesen hat: Hat sich die Datei inzwischen
 * geändert, bleibt sie, wie sie ist, und die Antwort bringt den neuen Stand.
 * Neue Dateien entstehen mit `wx`, überschreiben also nie etwas.
 */
import { randomBytes } from 'node:crypto'
import { lstat, mkdir, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { Language } from '../../shared/i18n'
import { canMove, closeRefusal, isArchived, isClosed, isOpenWork, moveRefusal, nextNumber, restorableTickets } from '../../shared/workflow/board'
import {
  addCriterion,
  archiveTicket,
  changeStatus,
  editFeatureSpec,
  featureInfo,
  featureMarkdown,
  folderSlug,
  ISSUE_FILE,
  readTicket,
  removeCriterion,
  reopenTicket,
  resolveTicket,
  restoreTicket,
  reviveTicket,
  setCriterion,
  setField,
  setSunset,
  sunsetTicket,
  ticketLocation,
  ticketMarkdown
} from '../../shared/workflow/markdown'
import { sniffImageType, TICKET_ASSETS, ticketImageName } from '../../shared/workflow/images'
import {
  MAX_TICKET_IMAGE_BYTES,
  MAX_TICKET_IMAGES,
  type CreateResult,
  type Feature,
  type FeatureEditResult,
  type SunsetResult,
  type Ticket,
  type TicketChange,
  type TicketImage,
  type TicketWriteResult,
  type WorkflowConfig
} from '../../shared/workflow/model'
import { FEATURE_SLUG, isReservedName, joinPath, pathProblem, relativePath } from '../../shared/workflow/paths'
import { bugCriteria, fileHeadings, firstTickets, reviveNotes, screenshotAlts, sunsetNotes } from '../../shared/workflow/prompt'
import { sha256OfText, replaceFile } from '../explorer/canvas-file'
import { resolveEntry } from '../explorer/entries'
import { writes } from '../explorer/write-guard'
import { isInside } from '../folders'
import { readText, readWorkflow, resolveRoot } from './read'

/** So viele Dateireferenzen trägt ein Ticket höchstens. */
const MAX_REFERENCES = 200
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
export function serially<T>(key: string, run: () => Promise<T>): Promise<T> {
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

/** Ist das Feature eingestellt (`Status: sunset` in `spec.md`)? */
async function isFeatureSunset(environmentPath: string, config: WorkflowConfig, feature: string): Promise<boolean> {
  const spec = await resolveEntry(environmentPath, joinPath(config.root, feature, 'spec.md'))
  return !!spec?.target && featureInfo(feature, await readText(spec.target)).sunset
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

/**
 * Dazu, was die Oberfläche schicken darf: `wontfix` beim Einstellen eines
 * Features und `revive` beim Wiederbeleben mit Zurücksetzen der Tickets.
 */
type Change = TicketChange | { kind: 'wontfix'; note: string } | { kind: 'revive'; note: (status: string) => string }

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
      return { text: isOpenWork(ticket) ? sunsetTicket(text, ticket.statusText || ticket.status, change.note) : text }
    case 'revive':
      return { text: ticket.status === 'wontfix' && ticket.sunsetFrom ? reviveTicket(text, ticket.sunsetFrom, change.note(ticket.sunsetFrom)) : text }
    case 'stage': {
      const refusal = moveRefusal(ticket, change.stage, config)
      // Geschlossene und archivierte wie bisher als `column`; `triage` mit eigenem Grund.
      if (refusal) return { refused: refusal === 'triage' ? 'triage' : 'column' }
      return { text: setField(text, 'stage', change.stage) }
    }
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
      return { text: resolveTicket(text, ticket.statusText || ticket.status) }
    }
    case 'reopen':
      return { text: isClosed(ticket) ? reopenTicket(text, ticket.resolvedFrom) : text }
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
    case 'status': {
      // Geschlossene und archivierte Tickets gehen über ihre eigenen Aktionen.
      if (isClosed(ticket) || isArchived(ticket)) return { refused: 'closed' }
      if (await isFeatureSunset(environmentPath, config, ticket.feature)) return { refused: 'sunset' }
      if (ticket.status === change.status) return { text }
      return { text: changeStatus(text, ticket.statusText, change.status) }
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
  const ticket = readTicket(path, text, sha256OfText(text))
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
    if (current === undefined || sha256OfText(current) !== hash) {
      await rm(temp, { force: true })
      const changed = current === undefined ? undefined : readTicket(path, current, sha256OfText(current))
      return { kind: 'changed', ticket: changed }
    }
    await replaceFile(temp, target)
    return { kind: 'saved', ticket: readTicket(path, applied.text, sha256OfText(applied.text))! }
  } catch (error) {
    await rm(temp, { force: true }).catch(() => undefined)
    return { kind: 'failed', message: message(error) }
  } finally {
    writes.end()
  }
}

/** Was ein neues Ticket mitbringt. `bug`: die Angaben eines Bugs, je ein Abschnitt; `images` nur dazu. */
interface NewTicket {
  feature: string
  title: string
  type: string
  description: string
  criteria?: readonly string[] | undefined
  bug?: { actual: string; expected: string; steps: string } | undefined
  images?: readonly TicketImage[] | undefined
}

/** Taugen die Bilder? Nur an einem Bug, höchstens `MAX_TICKET_IMAGES`, und der Inhalt trägt den genannten Typ. */
function imagesValid(input: NewTicket): boolean {
  const images = input.images ?? []
  if (!images.length) return true
  if (!input.bug || images.length > MAX_TICKET_IMAGES) return false
  return images.every(({ type, data }) => data.byteLength > 0 && data.byteLength <= MAX_TICKET_IMAGE_BYTES && sniffImageType(data) === type)
}

/**
 * Legt ein Ticket mit der nächsten freien Nummer an. Legt jemand gleichzeitig
 * eine Datei mit demselben Namen an, nimmt die App die nächste Nummer. Ein
 * neues Ticket ist `needs-triage` und steht darum in der Spalte dieses Status
 * (`columnOf`, workflow-board/44), ohne `stage`.
 *
 * Bilder eines Bugs kommen vor dem Ticket nach `issues/assets/NN-<slug>-<i>.<ext>`
 * und als Markdown-Bild unter „Was passiert“. Eine Nummer, zu der es dort
 * schon Bilder gibt, nimmt die App nicht, damit nichts überschrieben wird.
 */
export async function createTicket(
  environmentPath: string,
  config: WorkflowConfig,
  input: NewTicket,
  language: Language
): Promise<CreateResult> {
  if (relativePath(input.feature) !== input.feature || input.feature.includes('/') || !input.title.trim()) {
    return { kind: 'invalid', reason: 'name' }
  }
  if (!imagesValid(input)) return { kind: 'invalid', reason: 'image' }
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
  const images = input.images ?? []
  const assets = join(issues, TICKET_ASSETS)
  if (images.length) {
    try {
      await mkdir(assets)
      created.push(joinPath(config.root, input.feature, 'issues', TICKET_ASSETS))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') return { kind: 'failed', message: message(error), created }
    }
    // Ein Verweis an dieser Stelle könnte nach draußen führen.
    const stats = await lstat(assets).catch(() => undefined)
    if (!stats?.isDirectory()) return { kind: 'failed', message: `${TICKET_ASSETS}: ENOTDIR`, created }
  }
  for (let attempt = 0; attempt < CREATE_TRIES; attempt++) {
    let names: string[]
    try {
      names = await readdir(issues)
      if (images.length) names = [...names, ...(await readdir(assets))]
    } catch (error) {
      return { kind: 'failed', message: message(error), created }
    }
    const number = nextNumber(names.map((name) => ISSUE_FILE.exec(name)?.[1] ?? /^(\d+)-/.exec(name)?.[1] ?? '0'))
    const name = `${number}-${slug}.md`
    const headings = fileHeadings[language]
    const bug = input.bug
    const imageNames = images.map(({ type }, index) => ticketImageName(number, slug, index + 1, type))
    const pictures = imageNames.map((file, index) => `![${screenshotAlts[language](index + 1)}](${TICKET_ASSETS}/${file})`).join('\n')
    const text = ticketMarkdown({
      number, title: input.title, type: input.type, description: input.description, status: 'needs-triage',
      criteriaHeading: headings.criteria,
      // Das Kriterium zu den Schritten nur, wenn es Schritte gibt.
      criteria: input.criteria ?? (bug ? bugCriteria[language].slice(0, bug.steps.trim() ? 2 : 1) : undefined),
      sections: bug && [
        { heading: headings.actual, body: pictures ? `${bug.actual.trim()}\n\n${pictures}` : bug.actual },
        { heading: headings.expected, body: bug.expected },
        { heading: headings.steps, body: bug.steps }
      ]
    })
    const written: string[] = []
    writes.begin()
    try {
      for (const [index, image] of images.entries()) {
        const file = join(assets, imageNames[index]!)
        await writeFile(file, image.data, { flag: 'wx' })
        written.push(file)
      }
      await writeFile(join(issues, name), text, { encoding: 'utf8', flag: 'wx' })
      return { kind: 'created', path: joinPath(config.root, input.feature, 'issues', name) }
    } catch (error) {
      // Ohne Ticket keine Bilder: Was schon geschrieben ist, geht wieder.
      await Promise.all(written.map((file) => rm(file, { force: true }).catch(() => undefined)))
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
  language: Language,
  startSession: boolean
): Promise<string | undefined> {
  if (!startSession) return undefined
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
 * überschreibt nichts (der Weg aus einem Teilzustand). `startSession` ersetzt
 * für dieses eine Feature die Einstellung `featureSession`.
 */
export async function createFeature(
  environmentPath: string,
  config: WorkflowConfig,
  input: { slug: string; title: string; description: string; complete?: boolean | undefined; startSession?: boolean | undefined },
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
    return { kind: 'created', path: folder, ticket: await firstTicket(environmentPath, config, input.slug, join(target, 'issues'), language, input.startSession ?? config.featureSession) }
  } catch (error) {
    return { kind: 'failed', message: message(error), created }
  } finally {
    writes.end()
  }
}

/** Das Feature samt Ordner und allen Tickets, oder warum es nicht geht. */
async function findFeature(
  environmentPath: string,
  config: WorkflowConfig,
  id: string
): Promise<
  | { feature: Feature; folder: string; tickets: Ticket[] }
  | { kind: 'refused'; reason: 'gone' | 'outside' }
> {
  const { features, tickets } = await readWorkflow(environmentPath, config.root)
  const feature = features.find((one) => one.id === id)
  if (!feature) return { kind: 'refused', reason: 'gone' }
  const folder = (await resolveEntry(environmentPath, feature.path))?.target
  if (!folder) return { kind: 'refused', reason: 'outside' }
  return { feature, folder, tickets }
}

/**
 * Schreibt `spec.md` neu, oder legt sie an, wenn es sie nicht gab. Mit
 * `stillCurrent` wird vor dem Ersetzen noch einmal geprüft, ob die Datei so
 * ist, wie der Aufrufer sie kannte; sonst `'changed'`.
 */
async function writeSpec(
  folder: string,
  spec: string,
  current: string | undefined,
  next: string,
  stillCurrent?: (again: string | undefined) => boolean
): Promise<'saved' | 'changed'> {
  const temp = join(folder, `.spec.md.minimap-${randomBytes(6).toString('hex')}.tmp`)
  writes.begin()
  try {
    if (current === undefined) {
      await writeFile(spec, next, { encoding: 'utf8', flag: 'wx' })
      return 'saved'
    }
    await writeFile(temp, next, { encoding: 'utf8', flag: 'wx' })
    // Vergleichen und Ersetzen liegen nur durch dieses Lesen getrennt.
    if (stillCurrent && !stillCurrent(await readText(spec))) {
      await rm(temp, { force: true })
      return 'changed'
    }
    await replaceFile(temp, spec)
    return 'saved'
  } catch (error) {
    await rm(temp, { force: true }).catch(() => undefined)
    throw error
  } finally {
    writes.end()
  }
}

/** So oft versucht „Feature einstellen“ ein Ticket, das sich gerade ändert. */
const SUNSET_TRIES = 3

/**
 * Stellt ein Feature ein (`reason` gesetzt, auch leer) oder belebt es wieder
 * (`undefined`). Beim Einstellen werden zuerst die offenen Tickets `wontfix`,
 * jedes mit einem Vermerk und dem bisherigen Status in `sunset_from`; erst
 * dann bekommt `spec.md` den Status. So bleibt ein Feature nach einem Fehler
 * aktiv, und ein zweiter Versuch macht weiter.
 *
 * Beim Wiederbeleben wird zuerst `spec.md` aktiv; mit `restoreTickets`
 * bekommen danach die Tickets, die noch `wontfix` sind und `sunset_from`
 * tragen, ihren Status zurück. Nach einem Fehler macht ein zweiter Versuch
 * mit den übrigen weiter.
 */
export async function setFeatureSunset(
  environmentPath: string,
  config: WorkflowConfig,
  input: { feature: string; reason?: string | undefined; restoreTickets?: boolean | undefined },
  language: Language
): Promise<SunsetResult> {
  if (relativePath(input.feature) !== input.feature || input.feature.includes('/')) return { kind: 'refused', reason: 'outside' }
  const found = await findFeature(environmentPath, config, input.feature)
  if ('kind' in found) return found
  const { feature, folder, tickets } = found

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
  const written = await serially(spec, async (): Promise<SunsetResult> => {
    const current = await readText(spec)
    const text = current ?? featureMarkdown(feature.title, feature.description, fileHeadings[language].tickets)
    const next = setSunset(text, input.reason)
    if (next === current) return { kind: 'saved', tickets: done }
    try {
      await writeSpec(folder, spec, current, next)
      return { kind: 'saved', tickets: done }
    } catch (error) {
      return { kind: 'failed', message: message(error), tickets: done }
    }
  })
  if (written.kind !== 'saved' || input.reason !== undefined || !input.restoreTickets) return written

  const date = new Date().toISOString().slice(0, 10)
  let restored = 0
  for (const ticket of restorableTickets(tickets, feature.id)) {
    const result = await rewrite(environmentPath, config, ticket.path, { kind: 'revive', note: (status) => reviveNotes[language](date, status) }, language,
      (saved) => saved.status !== 'wontfix')
    if (result.kind === 'failed') return { kind: 'failed', message: result.message, tickets: restored }
    if (result.kind === 'saved') restored++
  }
  return { kind: 'saved', tickets: restored }
}

/** Setzt ein Ticket auf `wontfix`. Ändert es sich gerade, mit dem neuen Stand noch einmal. */
function wontfix(
  environmentPath: string,
  config: WorkflowConfig,
  path: string,
  note: string,
  language: Language
): Promise<{ kind: 'saved' | 'skipped' } | { kind: 'failed'; message: string }> {
  return rewrite(environmentPath, config, path, { kind: 'wontfix', note }, language, (saved) => saved.status === 'wontfix')
}

/**
 * Wendet eine Änderung des Einstellens oder Wiederbelebens auf ein Ticket an.
 * Ändert es sich gerade, mit dem neuen Stand noch einmal. `changed` sagt, ob
 * das gespeicherte Ticket die Änderung trägt; sonst war nichts zu tun.
 */
async function rewrite(
  environmentPath: string,
  config: WorkflowConfig,
  path: string,
  change: Change,
  language: Language,
  changed: (ticket: Ticket) => boolean
): Promise<{ kind: 'saved' | 'skipped' } | { kind: 'failed'; message: string }> {
  const target = await ticketTarget(environmentPath, config, path)
  if (!target) return { kind: 'skipped' }
  for (let attempt = 0; attempt < SUNSET_TRIES; attempt++) {
    const text = await readText(target)
    if (text === undefined) return { kind: 'skipped' }
    const result = await serially(target, () =>
      writeTicket(environmentPath, config, path, target, sha256OfText(text), change, language))
    if (result.kind === 'saved') return { kind: changed(result.ticket) ? 'saved' : 'skipped' }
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
  const found = await findFeature(environmentPath, config, input.feature)
  if ('kind' in found) return found
  const { feature, folder } = found
  const spec = join(folder, 'spec.md')
  return serially(spec, async () => {
    const current = await readText(spec)
    if ((current === undefined ? '' : sha256OfText(current)) !== input.hash) return { kind: 'changed' }
    const before = { title: feature.title }
    const after = { title: input.title, description: input.description }
    const next = current === undefined
      ? featureMarkdown(after.title, after.description.trim(), fileHeadings[language].tickets)
      : editFeatureSpec(current, before, after)
    if (next === current) return { kind: 'saved' }
    try {
      const written = await writeSpec(folder, spec, current, next, (again) => again !== undefined && sha256OfText(again) === input.hash)
      return { kind: written }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') return { kind: 'changed' }
      return { kind: 'failed', message: message(error) }
    }
  })
}
