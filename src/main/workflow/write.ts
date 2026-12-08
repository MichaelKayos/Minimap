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

/** Was eine Änderung über das Ticket und seine Umgebung wissen muss. */
interface ChangeContext {
  environmentPath: string
  config: WorkflowConfig
  ticket: Ticket
  text: string
  language: Language
}

type ChangeOf<K extends Change['kind']> = Extract<Change, { kind: K }>
type ChangeHandlers = { [K in Change['kind']]: (context: ChangeContext, change: ChangeOf<K>) => Applied | Promise<Applied> }

/** Der Status, den ein Vermerk festhält: das Statuswort, wie es in der Datei steht. */
const statusOf = (ticket: Ticket): string => ticket.statusText || ticket.status

/** Ein Kriterium ändern oder entfernen, wenn es noch da ist (siehe `criterionIndex`). */
function withCriterion(ticket: Ticket, change: { index: number; label: string }, apply: (index: number) => string): Applied {
  const index = criterionIndex(ticket, change)
  return index === undefined ? { refused: 'gone' } : { text: apply(index) }
}

async function addReference({ environmentPath, ticket, text }: ChangeContext, path: string): Promise<Applied> {
  const problem = pathProblem(path)
  if (problem) return { refused: problem }
  const checked = await checkReference(environmentPath, path)
  if (checked === undefined) return { refused: 'outside' }
  if (ticket.references.includes(checked)) return { text }
  if (ticket.references.length >= MAX_REFERENCES) return { refused: 'limit' }
  return { text: setField(text, 'references', [...ticket.references, checked]) }
}

function removeReference({ ticket, text }: ChangeContext, raw: string): Applied {
  const path = relativePath(raw) ?? raw
  if (!ticket.references.includes(path)) return { text }
  return { text: setField(text, 'references', ticket.references.filter((one) => one !== path)) }
}

async function resolveIfAllowed({ environmentPath, config, ticket, text }: ChangeContext): Promise<Applied> {
  const { tickets } = await readWorkflow(environmentPath, config.root)
  const refusal = closeRefusal(ticket, tickets.map((one) => (one.path === ticket.path ? ticket : one)))
  if (refusal) return { refused: refusal }
  return { text: resolveTicket(text, statusOf(ticket)) }
}

async function setManualStatus({ environmentPath, config, ticket, text }: ChangeContext, status: ChangeOf<'status'>['status']): Promise<Applied> {
  // Geschlossene und archivierte Tickets gehen über ihre eigenen Aktionen.
  if (isClosed(ticket) || isArchived(ticket)) return { refused: 'closed' }
  if (await isFeatureSunset(environmentPath, config, ticket.feature)) return { refused: 'sunset' }
  if (ticket.status === status) return { text }
  return { text: changeStatus(text, ticket.statusText, status) }
}

function linkSession({ config, ticket, text }: ChangeContext, { sessionId, stage }: ChangeOf<'linkSession'>): Applied {
  const next = setField(text, 'sessions', [...new Set([...ticket.sessions, sessionId])])
  const move = stage && stage !== ticket.stage && canMove(ticket, stage, config)
  return { text: move ? setField(next, 'stage', stage) : next }
}

function moveToStage({ config, ticket, text }: ChangeContext, stage: string): Applied {
  const refusal = moveRefusal(ticket, stage, config)
  // Geschlossene und archivierte wie bisher als `column`; `triage` mit eigenem Grund.
  if (refusal) return { refused: refusal === 'triage' ? 'triage' : 'column' }
  return { text: setField(text, 'stage', stage) }
}

/** Je Art der Änderung, was sie mit dem Text des Tickets macht, oder warum sie nicht geht. */
const changeHandlers: ChangeHandlers = {
  archive: ({ ticket, text }) => ({ text: isArchived(ticket) ? text : archiveTicket(text, statusOf(ticket)) }),
  restore: ({ ticket, text }) => ({ text: isArchived(ticket) ? restoreTicket(text, ticket.archivedFrom) : text }),
  wontfix: ({ ticket, text }, { note }) => ({ text: isOpenWork(ticket) ? sunsetTicket(text, statusOf(ticket), note) : text }),
  revive: ({ ticket, text }, { note }) =>
    ({ text: ticket.status === 'wontfix' && ticket.sunsetFrom ? reviveTicket(text, ticket.sunsetFrom, note(ticket.sunsetFrom)) : text }),
  stage: (context, { stage }) => moveToStage(context, stage),
  criterion: ({ ticket, text }, change) => withCriterion(ticket, change, (index) => setCriterion(text, index, change.checked)),
  addCriterion: ({ text, language }, { label }) => ({ text: addCriterion(text, label, fileHeadings[language].criteria) }),
  removeCriterion: ({ ticket, text }, change) => withCriterion(ticket, change, (index) => removeCriterion(text, index)),
  resolve: resolveIfAllowed,
  reopen: ({ ticket, text }) => ({ text: isClosed(ticket) ? reopenTicket(text, ticket.resolvedFrom) : text }),
  addReference: (context, { path }) => addReference(context, path),
  removeReference: (context, { path }) => removeReference(context, path),
  status: (context, { status }) => setManualStatus(context, status),
  linkSession
}

async function applyChange(context: ChangeContext, change: Change): Promise<Applied> {
  const handler = changeHandlers[change.kind] as (context: ChangeContext, change: Change) => Applied | Promise<Applied>
  return handler(context, change)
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

  const applied = await applyChange({ environmentPath, config, ticket, text, language }, change)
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

/** Legt einen Ordner an. `false`, wenn es ihn schon gab; andere Fehler gehen weiter. */
async function makeFolder(full: string): Promise<boolean> {
  try {
    await mkdir(full)
    return true
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false
    throw error
  }
}

/** Legt `issues/assets` an, wenn es fehlt. Die Fehlermeldung, wenn es nicht geht oder dort kein Ordner ist. */
async function prepareAssets(assets: string, relative: string, created: string[]): Promise<string | undefined> {
  try {
    if (await makeFolder(assets)) created.push(relative)
  } catch (error) {
    return message(error)
  }
  // Ein Verweis an dieser Stelle könnte nach draußen führen.
  const stats = await lstat(assets).catch(() => undefined)
  return stats?.isDirectory() ? undefined : `${TICKET_ASSETS}: ENOTDIR`
}

/** Die vergebenen Nummern in `issues/` und, wenn es Bilder gibt, in `issues/assets`. */
async function usedNumbers(issues: string, assets: string | undefined): Promise<string[]> {
  const names = await readdir(issues)
  const all = assets ? [...names, ...(await readdir(assets))] : names
  return all.map((name) => ISSUE_FILE.exec(name)?.[1] ?? /^(\d+)-/.exec(name)?.[1] ?? '0')
}

/** Der Text eines neuen Tickets. Ein Bug bekommt seine Abschnitte, die Bilder unter „Was passiert“. */
function newTicketText(input: NewTicket, number: string, imageNames: readonly string[], language: Language): string {
  const headings = fileHeadings[language]
  const bug = input.bug
  const pictures = imageNames.map((file, index) => `![${screenshotAlts[language](index + 1)}](${TICKET_ASSETS}/${file})`).join('\n')
  return ticketMarkdown({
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
}

/**
 * Schreibt erst die Bilder, dann das Ticket, alle mit `wx`. `taken`, wenn
 * einer der Namen schon vergeben ist; andere Fehler gehen weiter. Ohne Ticket
 * keine Bilder: Was schon geschrieben ist, geht wieder.
 */
async function writeTicketFiles(
  ticket: string,
  text: string,
  images: readonly { file: string; data: TicketImage['data'] }[]
): Promise<'written' | 'taken'> {
  const written: string[] = []
  writes.begin()
  try {
    for (const { file, data } of images) {
      await writeFile(file, data, { flag: 'wx' })
      written.push(file)
    }
    await writeFile(ticket, text, { encoding: 'utf8', flag: 'wx' })
    return 'written'
  } catch (error) {
    await Promise.all(written.map((file) => rm(file, { force: true }).catch(() => undefined)))
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    return 'taken'
  } finally {
    writes.end()
  }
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
  const assets = images.length ? join(issues, TICKET_ASSETS) : undefined
  const failed = (problem: string): CreateResult => ({ kind: 'failed', message: problem, created })
  const assetsProblem = assets && await prepareAssets(assets, joinPath(config.root, input.feature, 'issues', TICKET_ASSETS), created)
  if (assetsProblem) return failed(assetsProblem)
  for (let attempt = 0; attempt < CREATE_TRIES; attempt++) {
    try {
      const number = nextNumber(await usedNumbers(issues, assets))
      const name = `${number}-${slug}.md`
      const imageNames = images.map(({ type }, index) => ticketImageName(number, slug, index + 1, type))
      const files = images.map(({ data }, index) => ({ file: join(assets!, imageNames[index]!), data }))
      if ((await writeTicketFiles(join(issues, name), newTicketText(input, number, imageNames, language), files)) === 'written') {
        return { kind: 'created', path: joinPath(config.root, input.feature, 'issues', name) }
      }
    } catch (error) {
      return failed(message(error))
    }
  }
  return failed('EEXIST')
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
  input: NewFeature,
  language: Language
): Promise<CreateResult> {
  if (!FEATURE_SLUG.test(input.slug) || !input.title.trim()) return { kind: 'invalid', reason: 'name' }
  if (isReservedName(input.slug)) return { kind: 'invalid', reason: 'reserved' }
  const folder = joinPath(config.root, input.slug)
  const created: string[] = []
  const root = await ensureRoot(environmentPath, config.root, created)
  if ('kind' in root) return root
  const target = join(root.path, input.slug)
  const refusal = await claimFeatureFolder(environmentPath, root.path, input, folder, created)
  if (refusal) return refusal

  writes.begin()
  try {
    await writeFeatureFiles(target, folder, input, created, language)
    return { kind: 'created', path: folder, ticket: await firstTicket(environmentPath, config, input.slug, join(target, 'issues'), language, input.startSession ?? config.featureSession) }
  } catch (error) {
    return { kind: 'failed', message: message(error), created }
  } finally {
    writes.end()
  }
}

/** Was ein neues Feature mitbringt; siehe `createFeature`. */
interface NewFeature {
  slug: string
  title: string
  description: string
  complete?: boolean | undefined
  startSession?: boolean | undefined
}

/**
 * Der Basisordner auf der Platte. Fehlt er, entsteht er, aber nur, wenn der
 * vorhandene Teil des Pfads nicht nach draußen zeigt.
 */
async function ensureRoot(environmentPath: string, rootPath: string, created: string[]): Promise<{ path: string } | CreateResult> {
  const root = await resolveRoot(environmentPath, rootPath)
  if (!('problem' in root)) return root
  if (root.problem !== 'missing') return { kind: 'invalid', reason: 'root' }
  // Erst prüfen, wohin der vorhandene Teil des Pfads zeigt: Nichts entsteht außerhalb.
  if ((await checkReference(environmentPath, rootPath)) === undefined) return { kind: 'invalid', reason: 'root' }
  try {
    await mkdir(join(environmentPath, ...rootPath.split('/')), { recursive: true })
    created.push(rootPath)
  } catch (error) {
    return { kind: 'failed', message: message(error), created }
  }
  const again = await resolveRoot(environmentPath, rootPath)
  return 'problem' in again ? { kind: 'invalid', reason: 'root' } : again
}

/**
 * Legt den Feature-Ordner an. Gibt es ihn schon, nur mit `complete` und wenn
 * er in der Umgebung liegt; sonst `exists`. `undefined`, wenn es weitergeht.
 */
async function claimFeatureFolder(
  environmentPath: string,
  rootPath: string,
  input: NewFeature,
  folder: string,
  created: string[]
): Promise<CreateResult | undefined> {
  try {
    // Auch unter macOS und Windows, die Groß- und Kleinschreibung nicht trennen.
    const taken = (await readdir(rootPath)).some((name) => name.toLowerCase() === input.slug)
    if (!taken) {
      await mkdir(join(rootPath, input.slug))
      created.push(folder)
      return undefined
    }
    if (!input.complete || !(await resolveEntry(environmentPath, folder))?.target) return { kind: 'exists', path: folder }
    return undefined
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return { kind: 'exists', path: folder }
    return { kind: 'failed', message: message(error), created }
  }
}

/** Schreibt `spec.md` und legt `issues/` an. Mit `complete` bleibt eine vorhandene `spec.md` stehen. */
async function writeFeatureFiles(target: string, folder: string, input: NewFeature, created: string[], language: Language): Promise<void> {
  const spec = featureMarkdown(input.title.trim(), input.description.trim(), fileHeadings[language].tickets)
  try {
    await writeFile(join(target, 'spec.md'), spec, { encoding: 'utf8', flag: 'wx' })
    created.push(joinPath(folder, 'spec.md'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST' || !input.complete) throw error
  }
  if (await makeFolder(join(target, 'issues'))) created.push(joinPath(folder, 'issues'))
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
  spec: string,
  current: string | undefined,
  next: string,
  stillCurrent?: (again: string | undefined) => boolean
): Promise<'saved' | 'changed'> {
  writes.begin()
  try {
    if (current === undefined) {
      await writeFile(spec, next, { encoding: 'utf8', flag: 'wx' })
      return 'saved'
    }
    return await replaceChecked(spec, next, stillCurrent && (async () => stillCurrent(await readText(spec))))
  } finally {
    writes.end()
  }
}

/**
 * Ersetzt `target` durch `text`: erst in eine Temp-Datei daneben, die dann die
 * Datei ersetzt. `stillCurrent` liest davor noch einmal; passt der Stand nicht
 * mehr, bleibt die Datei, wie sie ist (`'changed'`). Fehler gehen weiter, die
 * Temp-Datei nicht. `writes.begin()` ist Sache des Aufrufers.
 */
export async function replaceChecked(
  target: string,
  text: string,
  stillCurrent?: () => Promise<boolean>
): Promise<'saved' | 'changed'> {
  const temp = join(dirname(target), `.${basename(target)}.minimap-${randomBytes(6).toString('hex')}.tmp`)
  try {
    await writeFile(temp, text, { encoding: 'utf8', flag: 'wx' })
    // Vergleichen und Ersetzen liegen nur durch dieses Lesen getrennt.
    if (stillCurrent && !(await stillCurrent())) {
      await rm(temp, { force: true })
      return 'changed'
    }
    await replaceFile(temp, target)
    return 'saved'
  } catch (error) {
    await rm(temp, { force: true }).catch(() => undefined)
    throw error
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
  const sunset = { environmentPath, config, language, ...found }

  const done = input.reason === undefined ? 0 : await sunsetTickets(sunset, input.reason)
  if (typeof done !== 'number') return done
  const written = await writeSunsetSpec(sunset, input.reason, done)
  if (written.kind !== 'saved' || input.reason !== undefined || !input.restoreTickets) return written
  return reviveTickets(sunset)
}

/** Was Einstellen und Wiederbeleben über ein Feature wissen müssen. */
interface SunsetContext {
  environmentPath: string
  config: WorkflowConfig
  language: Language
  feature: Feature
  folder: string
  tickets: Ticket[]
}

const today = (): string => new Date().toISOString().slice(0, 10)

/** Setzt die offenen Tickets des Features auf `wontfix`. Wie viele es wurden, oder der Fehler. */
async function sunsetTickets({ environmentPath, config, language, feature, tickets }: SunsetContext, reason: string): Promise<number | SunsetResult> {
  const date = today()
  let done = 0
  for (const ticket of tickets.filter((one) => one.feature === feature.id && isOpenWork(one))) {
    const note = sunsetNotes[language](date, ticket.status, reason.replace(/\s+/g, ' ').trim())
    const result = await wontfix(environmentPath, config, ticket.path, note, language)
    if (result.kind === 'failed') return { kind: 'failed', message: result.message, tickets: done }
    if (result.kind === 'saved') done++
  }
  return done
}

/** Setzt den Status in `spec.md` (`reason`: eingestellt, `undefined`: aktiv) und legt eine fehlende an. */
function writeSunsetSpec({ language, feature, folder }: SunsetContext, reason: string | undefined, done: number): Promise<SunsetResult> {
  const spec = join(folder, 'spec.md')
  return serially(spec, async (): Promise<SunsetResult> => {
    const current = await readText(spec)
    const text = current ?? featureMarkdown(feature.title, feature.description, fileHeadings[language].tickets)
    const next = setSunset(text, reason)
    if (next === current) return { kind: 'saved', tickets: done }
    try {
      await writeSpec(spec, current, next)
      return { kind: 'saved', tickets: done }
    } catch (error) {
      return { kind: 'failed', message: message(error), tickets: done }
    }
  })
}

/** Gibt den Tickets, die noch `wontfix` sind und `sunset_from` tragen, ihren Status zurück. */
async function reviveTickets({ environmentPath, config, language, feature, tickets }: SunsetContext): Promise<SunsetResult> {
  const date = today()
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
      const written = await writeSpec(spec, current, next, (again) => again !== undefined && sha256OfText(again) === input.hash)
      return { kind: written }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') return { kind: 'changed' }
      return { kind: 'failed', message: message(error) }
    }
  })
}
