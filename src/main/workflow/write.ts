/**
 * Schreibt Änderungen des Boards in die Markdown-Dateien
 * (.scratch/workflow-board/issues/05, 06, 07, 08). Eine Änderung gilt nur für den
 * Stand, den die Oberfläche gelesen hat: Hat sich die Datei inzwischen
 * geändert, bleibt sie, wie sie ist, und die Antwort bringt den neuen Stand.
 * Neue Dateien entstehen mit `wx`, überschreiben also nie etwas.
 */
import { join } from 'node:path'
import type { Language } from '../../shared/i18n'
import { applyTicketChange, factsNeeded, newTicketText, type Change, type ChangeFacts, type NewTicket } from '../../shared/workflow/apply-change'
import { isOpenWork, nextNumber, restorableTickets } from '../../shared/workflow/board'
import { featureSpecMarkdown, setSpecEpic } from '../../shared/workflow/epics'
import { editFeatureSpec, featureInfo, featureMarkdown, folderSlug, ISSUE_FILE, readTicket, setSunset, ticketLocation } from '../../shared/workflow/markdown'
import { sniffImageType, TICKET_ASSETS, ticketImageName } from '../../shared/workflow/images'
import {
  MAX_TICKET_IMAGE_BYTES,
  MAX_TICKET_IMAGES,
  type CreateResult,
  type EpicAssignment,
  type Feature,
  type FeatureEditResult,
  type SunsetResult,
  type Ticket,
  type TicketChange,
  type TicketImage,
  type TicketWriteResult,
  type WorkflowConfig
} from '../../shared/workflow/model'
import { FEATURE_SLUG, isReservedName, joinPath, relativePath } from '../../shared/workflow/paths'
import { fileHeadings, firstTickets, sunsetNotes } from '../../shared/workflow/prompt'
import type { FileReason, Refused, TextVersion } from '../ports/environment-files'
import { environmentFilesPort } from '../environment-files'
import { checkRoot, readWorkflow } from './read'

/** So oft sucht die App eine freie Nummer, wenn gleichzeitig jemand anlegt. */
const CREATE_TRIES = 20

/** Die Meldung zu einem Grund des Datei-Ports: der Grund und der Eintrag, nie eine Meldung des Systems. */
export const reasonText = (reason: FileReason, entry: string): string => `${reason}: ${entry}`

/** Welche Gründe beim Schreiben einer Datei der App ein eigenes Ergebnis haben; die übrigen sind `failed`. */
const WRITE_OUTCOMES: Partial<Record<FileReason, 'refused' | 'exists' | 'changed'>> = { outside: 'refused', exists: 'exists', changed: 'changed' }

/** Das Ergebnis eines Schreibens zu einem Grund des Datei-Ports (Konfiguration und Vorlagen). */
export function writeOutcome(reason: FileReason, entry: string): { kind: 'refused' | 'exists' | 'changed' } | { kind: 'failed'; message: string } {
  const kind = WRITE_OUTCOMES[reason]
  return kind ? { kind } : { kind: 'failed', message: reasonText(reason, entry) }
}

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

/** Ein Ticket im Basisordner, relativ zur Umgebung; `undefined`, wenn `path` keines ist. */
function ticketEntry(config: WorkflowConfig, path: string): string | undefined {
  const relative = relativePath(path)
  if (!relative || !relative.startsWith(`${config.root}/`) || !ticketLocation(relative)) return undefined
  if (relative.split('/').length !== config.root.split('/').length + 3) return undefined
  return relative
}

/** Der Schlüssel für `serially`: ein Eintrag einer Umgebung. */
const queueKey = (environmentPath: string, entry: string): string => join(environmentPath, ...entry.split('/'))

/** Der Text eines Eintrags mit seiner Version; `undefined`, wenn er sich nicht als Text lesen lässt. */
async function readEntry(environmentPath: string, entry: string): Promise<TextVersion | undefined> {
  const read = await environmentFilesPort().readText(environmentPath, entry)
  return 'text' in read ? read : undefined
}

/**
 * Prüft eine Referenz: ein relativer Pfad, der auch nach dem Auflösen von
 * Verweisen in der Umgebung liegt. Fehlen darf die Datei. Siehe
 * `EnvironmentFiles.checkReference`.
 */
export const checkReference = (environmentPath: string, path: string): Promise<string | undefined> =>
  environmentFilesPort().checkReference(environmentPath, path)

/** Die Namen in einem Ordner der Umgebung, oder warum es sie nicht gibt. */
async function namesIn(environmentPath: string, folder: string): Promise<string[] | Refused> {
  const entries = await environmentFilesPort().list(environmentPath, folder)
  return Array.isArray(entries) ? entries.map(({ name }) => name) : entries
}

/** Ist das Feature eingestellt (`Status: sunset` in `spec.md`)? */
async function isFeatureSunset(environmentPath: string, config: WorkflowConfig, feature: string): Promise<boolean> {
  const spec = await readEntry(environmentPath, joinPath(config.root, feature, 'spec.md'))
  return !!spec && featureInfo(feature, spec.text).sunset
}

/** Holt die Fakten, die `change` braucht (`factsNeeded`). */
async function gatherFacts(environmentPath: string, config: WorkflowConfig, ticket: Ticket, change: Change): Promise<ChangeFacts> {
  const needed = factsNeeded(change)
  const facts: ChangeFacts = {}
  if (needed.reference !== undefined) facts.reference = (await checkReference(environmentPath, needed.reference)) ?? null
  if (needed.board) facts.boardTickets = (await readWorkflow(environmentPath, config.root)).tickets
  if (needed.sunset) facts.featureSunset = await isFeatureSunset(environmentPath, config, ticket.feature)
  return facts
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
  const entry = ticketEntry(config, path)
  if (!entry) return { kind: 'refused', reason: 'outside' }
  return serially(queueKey(environmentPath, entry), () => writeTicket(environmentPath, config, entry, hash, change, language))
}

/** `path`: das Ticket, relativ zur Umgebung (`ticketEntry`). `hash`: die Version, gegen die es schreibt. */
async function writeTicket(
  environmentPath: string,
  config: WorkflowConfig,
  path: string,
  hash: string,
  change: Change,
  language: Language
): Promise<TicketWriteResult> {
  const read = await readEntry(environmentPath, path)
  if (!read) return { kind: 'changed' }
  const ticket = readTicket(path, read.text, read.version)
  if (!ticket) return { kind: 'refused', reason: 'outside' }
  if (ticket.hash !== hash) return { kind: 'changed', ticket }

  const facts = await gatherFacts(environmentPath, config, ticket, change)
  const applied = applyTicketChange(ticket, read.text, change, facts, config, language)
  if ('refused' in applied) return { kind: 'refused', reason: applied.refused }
  if (applied.text === read.text) return { kind: 'saved', ticket }

  const written = await environmentFilesPort().writeText(environmentPath, path, applied.text, { version: hash })
  if ('version' in written) return { kind: 'saved', ticket: readTicket(path, applied.text, written.version)! }
  if (written.reason !== 'changed') return { kind: 'failed', message: reasonText(written.reason, path) }
  const current = await readEntry(environmentPath, path)
  return { kind: 'changed', ticket: current && readTicket(path, current.text, current.version) }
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
  const root = await checkRoot(environmentPath, config.root)
  if ('problem' in root) return { kind: 'invalid', reason: 'root' }
  const feature = joinPath(config.root, input.feature)
  if (typeof (await environmentFilesPort().kind(environmentPath, feature)) === 'object') return { kind: 'invalid', reason: 'root' }
  // Ein eingestelltes Feature bekommt keine neue Arbeit.
  if (await isFeatureSunset(environmentPath, config, input.feature)) return { kind: 'invalid', reason: 'sunset' }
  const issues = joinPath(feature, 'issues')
  const created: string[] = []
  const made = await environmentFilesPort().makeFolder(environmentPath, issues)
  if (typeof made === 'object') return { kind: 'failed', message: reasonText(made.reason, issues), created }
  if (made === 'created') created.push(issues)
  return serially(queueKey(environmentPath, issues), () => writeNewTicket(environmentPath, input, issues, created, language))
}

/** Legt `issues/assets` an, wenn es fehlt. Die Meldung, wenn es nicht geht oder dort kein Ordner ist. */
async function prepareAssets(environmentPath: string, assets: string, created: string[]): Promise<string | undefined> {
  const made = await environmentFilesPort().makeFolder(environmentPath, assets)
  if (typeof made === 'object') return reasonText(made.reason, assets)
  if (made === 'created') created.push(assets)
  // Ein Verweis an dieser Stelle könnte nach draußen führen.
  return (await environmentFilesPort().kind(environmentPath, assets, { follow: false })) === 'folder' ? undefined : reasonText('not-a-file', assets)
}

/** Die vergebenen Nummern in `issues/` und, wenn es Bilder gibt, in `issues/assets`. */
async function usedNumbers(environmentPath: string, issues: string, assets: string | undefined): Promise<string[] | Refused> {
  const names = await namesIn(environmentPath, issues)
  if (!Array.isArray(names)) return names
  const more = assets ? await namesIn(environmentPath, assets) : []
  if (!Array.isArray(more)) return more
  return [...names, ...more].map((name) => ISSUE_FILE.exec(name)?.[1] ?? /^(\d+)-/.exec(name)?.[1] ?? '0')
}

/**
 * Schreibt erst die Bilder, dann das Ticket, alle mit `wx`. `taken`, wenn
 * einer der Namen schon vergeben ist; sonst bei einem Fehler dessen Meldung.
 * Ohne Ticket keine Bilder: Was schon geschrieben ist, geht wieder.
 */
async function writeTicketFiles(
  environmentPath: string,
  ticket: string,
  text: string,
  images: readonly { file: string; data: TicketImage['data'] }[]
): Promise<'written' | 'taken' | { problem: string }> {
  const written: string[] = []
  const rollBack = (): Promise<unknown> => Promise.all(written.map((file) => environmentFilesPort().remove(environmentPath, file)))
  for (const { file, data } of [...images, { file: ticket, data: text }]) {
    const made = await environmentFilesPort().createExclusive(environmentPath, file, data)
    if ('reason' in made) {
      await rollBack()
      return made.reason === 'exists' ? 'taken' : { problem: reasonText(made.reason, file) }
    }
    written.push(file)
  }
  return 'written'
}

/** `issues`: der Ordner des Features, relativ zur Umgebung. */
async function writeNewTicket(
  environmentPath: string,
  input: NewTicket,
  issues: string,
  created: string[],
  language: Language
): Promise<CreateResult> {
  const slug = folderSlug(input.title) || 'ticket'
  const images = input.images ?? []
  const assets = images.length ? joinPath(issues, TICKET_ASSETS) : undefined
  const failed = (problem: string): CreateResult => ({ kind: 'failed', message: problem, created })
  const assetsProblem = assets && await prepareAssets(environmentPath, assets, created)
  if (assetsProblem) return failed(assetsProblem)
  for (let attempt = 0; attempt < CREATE_TRIES; attempt++) {
    const used = await usedNumbers(environmentPath, issues, assets)
    if (!Array.isArray(used)) return failed(reasonText(used.reason, issues))
    const number = nextNumber(used)
    const name = `${number}-${slug}.md`
    const imageNames = images.map(({ type }, index) => ticketImageName(number, slug, index + 1, type))
    const files = images.map(({ data }, index) => ({ file: joinPath(assets!, imageNames[index]!), data }))
    const result = await writeTicketFiles(environmentPath, joinPath(issues, name), newTicketText(input, number, imageNames, language), files)
    if (result === 'written') return { kind: 'created', path: joinPath(issues, name) }
    if (result !== 'taken') return failed(result.problem)
  }
  return failed(reasonText('exists', issues))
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
  language: Language,
  startSession: boolean
): Promise<string | undefined> {
  if (!startSession) return undefined
  const names = await namesIn(environmentPath, joinPath(config.root, feature, 'issues'))
  if (!Array.isArray(names) || names.some((name) => ISSUE_FILE.test(name))) return undefined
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
  if (root) return root
  const refusal = await claimFeatureFolder(environmentPath, config.root, input, folder, created)
  if (refusal) return refusal
  const problem = await writeFeatureFiles(environmentPath, folder, input, created, language)
  if (problem) return { kind: 'failed', message: problem, created }
  return { kind: 'created', path: folder, ticket: await firstTicket(environmentPath, config, input.slug, language, input.startSession ?? config.featureSession) }
}

/** Was ein neues Feature mitbringt; siehe `createFeature`. */
interface NewFeature {
  slug: string
  title: string
  description: string
  complete?: boolean | undefined
  startSession?: boolean | undefined
  /** Das Epic (workflow-board/50): kommt als `epic:` in die neue `spec.md`. */
  epic?: string | undefined
}

/**
 * Der Basisordner. Fehlt er, entsteht er, aber nur, wenn der vorhandene Teil
 * des Pfads nicht nach draußen zeigt. `undefined`, wenn es ihn danach gibt.
 */
async function ensureRoot(environmentPath: string, rootPath: string, created: string[]): Promise<CreateResult | undefined> {
  const root = await checkRoot(environmentPath, rootPath)
  if (!('problem' in root)) return undefined
  if (root.problem !== 'missing') return { kind: 'invalid', reason: 'root' }
  // Nichts entsteht außerhalb: Der Port prüft, wohin der vorhandene Teil des Pfads zeigt.
  const made = await environmentFilesPort().makeFolder(environmentPath, rootPath, { parents: true })
  if (typeof made === 'object') {
    return made.reason === 'outside' ? { kind: 'invalid', reason: 'root' } : { kind: 'failed', message: reasonText(made.reason, rootPath), created }
  }
  created.push(rootPath)
  return 'problem' in (await checkRoot(environmentPath, rootPath)) ? { kind: 'invalid', reason: 'root' } : undefined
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
  const names = await namesIn(environmentPath, rootPath)
  if (!Array.isArray(names)) return { kind: 'failed', message: reasonText(names.reason, rootPath), created }
  // Auch unter macOS und Windows, die Groß- und Kleinschreibung nicht trennen.
  const taken = names.some((name) => name.toLowerCase() === input.slug)
  if (!taken) {
    const made = await environmentFilesPort().makeFolder(environmentPath, folder)
    if (made === 'exists' || (typeof made === 'object' && made.reason === 'exists')) return { kind: 'exists', path: folder }
    if (typeof made === 'object') return { kind: 'failed', message: reasonText(made.reason, folder), created }
    created.push(folder)
    return undefined
  }
  if (!input.complete || typeof (await environmentFilesPort().kind(environmentPath, folder)) === 'object') return { kind: 'exists', path: folder }
  return undefined
}

/** Schreibt `spec.md` und legt `issues/` an. Mit `complete` bleibt eine vorhandene `spec.md` stehen. Die Meldung, wenn es scheitert. */
async function writeFeatureFiles(
  environmentPath: string,
  folder: string,
  input: NewFeature,
  created: string[],
  language: Language
): Promise<string | undefined> {
  const spec = joinPath(folder, 'spec.md')
  const text = featureSpecMarkdown({ title: input.title.trim(), description: input.description.trim(), epic: input.epic, ticketsHeading: fileHeadings[language].tickets })
  const made = await environmentFilesPort().createExclusive(environmentPath, spec, text)
  if ('version' in made) created.push(spec)
  else if (made.reason !== 'exists' || !input.complete) return reasonText(made.reason, spec)
  else if (input.epic) {
    const problem = await setExistingSpecEpic(environmentPath, spec, input.epic)
    if (problem) return problem
  }
  const issues = joinPath(folder, 'issues')
  const folderMade = await environmentFilesPort().makeFolder(environmentPath, issues)
  if (typeof folderMade === 'object') return reasonText(folderMade.reason, issues)
  if (folderMade === 'created') created.push(issues)
  return undefined
}

/**
 * Beim Ergänzen eines Teilzustands: Das gewählte Epic kommt in die vorhandene
 * `spec.md`; nur die Zeile `epic:` ändert sich. Lesen und Schreiben liegen in
 * einem Abschnitt und das Schreiben ist an den gelesenen Stand gebunden; hat
 * sich die Datei dazwischen geändert, bleibt sie, und das Anlegen meldet es.
 */
function setExistingSpecEpic(environmentPath: string, spec: string, epic: string): Promise<string | undefined> {
  return serially(queueKey(environmentPath, spec), async () => {
    const current = await readEntry(environmentPath, spec)
    if (current === undefined) return undefined
    const next = setSpecEpic(current.text, epic)
    if (next === current.text) return undefined
    const written = await writeSpec(environmentPath, spec, current, next)
    if (written === 'saved') return undefined
    return written === 'changed' ? reasonText('changed', spec) : written.problem
  })
}

/** Das Feature samt allen Tickets, oder warum es nicht geht. */
async function findFeature(
  environmentPath: string,
  config: WorkflowConfig,
  id: string
): Promise<
  | { feature: Feature; tickets: Ticket[] }
  | { kind: 'refused'; reason: 'gone' | 'outside' }
> {
  const { features, tickets } = await readWorkflow(environmentPath, config.root)
  const feature = features.find((one) => one.id === id)
  if (!feature) return { kind: 'refused', reason: 'gone' }
  if (typeof (await environmentFilesPort().kind(environmentPath, feature.path)) === 'object') return { kind: 'refused', reason: 'outside' }
  return { feature, tickets }
}

/**
 * Schreibt `spec.md` neu, aber nur, wenn sie noch `current` ist, oder legt sie
 * an, wenn es sie nicht gab. Sonst `'changed'`, und die Datei bleibt; bei
 * einem Fehler dessen Meldung.
 */
async function writeSpec(environmentPath: string, spec: string, current: TextVersion | undefined, next: string): Promise<'saved' | 'changed' | { problem: string }> {
  const written = current === undefined
    ? await environmentFilesPort().createExclusive(environmentPath, spec, next)
    : await environmentFilesPort().writeText(environmentPath, spec, next, { version: current.version })
  if ('version' in written) return 'saved'
  return written.reason === 'changed' || written.reason === 'exists' ? 'changed' : { problem: reasonText(written.reason, spec) }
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

/**
 * Setzt den Status in `spec.md` (`reason`: eingestellt, `undefined`: aktiv) und
 * legt eine fehlende an. Nur über den gelesenen Stand: Ändert sich die Datei
 * dazwischen, mit dem neuen Stand noch einmal, wie bei den Tickets.
 */
function writeSunsetSpec({ environmentPath, language, feature }: SunsetContext, reason: string | undefined, done: number): Promise<SunsetResult> {
  const spec = joinPath(feature.path, 'spec.md')
  return serially(queueKey(environmentPath, spec), async (): Promise<SunsetResult> => {
    for (let attempt = 0; attempt < SUNSET_TRIES; attempt++) {
      const current = await readEntry(environmentPath, spec)
      const text = current?.text ?? featureMarkdown(feature.title, feature.description, fileHeadings[language].tickets)
      const next = setSunset(text, reason)
      if (next === current?.text) return { kind: 'saved', tickets: done }
      const written = await writeSpec(environmentPath, spec, current, next)
      if (written === 'saved') return { kind: 'saved', tickets: done }
      if (written !== 'changed') return { kind: 'failed', message: written.problem, tickets: done }
    }
    return { kind: 'failed', message: spec, tickets: done }
  })
}

/** Gibt den Tickets, die noch `wontfix` sind und `sunset_from` tragen, ihren Status zurück. */
async function reviveTickets({ environmentPath, config, language, feature, tickets }: SunsetContext): Promise<SunsetResult> {
  const date = today()
  let restored = 0
  for (const ticket of restorableTickets(tickets, feature.id)) {
    const result = await rewrite(environmentPath, config, ticket.path, { kind: 'revive', date }, language,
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
  const entry = ticketEntry(config, path)
  if (!entry || typeof (await environmentFilesPort().kind(environmentPath, entry)) === 'object') return { kind: 'skipped' }
  for (let attempt = 0; attempt < SUNSET_TRIES; attempt++) {
    const read = await readEntry(environmentPath, entry)
    if (!read) return { kind: 'skipped' }
    const result = await serially(queueKey(environmentPath, entry), () =>
      writeTicket(environmentPath, config, entry, read.version, change, language))
    if (result.kind === 'saved') return { kind: changed(result.ticket) ? 'saved' : 'skipped' }
    if (result.kind === 'failed') return result
    if (result.kind === 'refused') return { kind: 'skipped' }
  }
  return { kind: 'failed', message: path }
}

/**
 * „Feature bearbeiten“: Name und Beschreibung in `spec.md`, wenn sie noch den
 * Stand `hash` hat (leer: Es gab keine). Der Ordner bleibt, wie er ist.
 * `epic` (workflow-board/50): fehlt es, bleibt die Zeile `epic:`, wie sie ist;
 * `''` entfernt sie, eine ID setzt sie.
 */
export async function editFeature(
  environmentPath: string,
  config: WorkflowConfig,
  input: { feature: string; hash: string; title: string; description: string; epic?: string | undefined },
  language: Language
): Promise<FeatureEditResult> {
  if (relativePath(input.feature) !== input.feature || input.feature.includes('/') || !input.title.trim()) {
    return { kind: 'refused', reason: 'outside' }
  }
  const found = await findFeature(environmentPath, config, input.feature)
  if ('kind' in found) return found
  const { feature } = found
  return writeFeatureSpec(environmentPath, joinPath(feature.path, 'spec.md'), input.hash, (current) => {
    if (current === undefined) {
      return featureSpecMarkdown({ title: input.title, description: input.description.trim(), epic: input.epic, ticketsHeading: fileHeadings[language].tickets })
    }
    const edited = editFeatureSpec(current, { title: feature.title }, { title: input.title, description: input.description })
    return input.epic === undefined ? edited : setSpecEpic(edited, input.epic || undefined)
  })
}

/**
 * Liest `spec.md`, prüft den Stand `hash` (leer: Es gab keine) und schreibt,
 * was `next` daraus macht; ohne Änderung (`undefined` oder gleicher Text) bleibt die Datei.
 */
function writeFeatureSpec(
  environmentPath: string,
  spec: string,
  hash: string,
  next: (current: string | undefined) => string | undefined
): Promise<FeatureEditResult> {
  return serially(queueKey(environmentPath, spec), async (): Promise<FeatureEditResult> => {
    const current = await readEntry(environmentPath, spec)
    if ((current?.version ?? '') !== hash) return { kind: 'changed' }
    const text = next(current?.text)
    if (text === undefined || text === current?.text) return { kind: 'saved' }
    const written = await writeSpec(environmentPath, spec, current, text)
    return typeof written === 'string' ? { kind: written } : { kind: 'failed', message: written.problem }
  })
}

/**
 * „Features zuordnen“, „Epic …“, „Aus Epic entfernen“ und das Löschen eines
 * Epics (workflow-board/50): setzt in der `spec.md` jedes Features nur die
 * Zeile `epic:` (`epic` leer: entfernt sie); Titel, Beschreibung und der Rest
 * der Datei bleiben. Jedes Feature hat seinen gelesenen Stand `hash`; hat sich
 * seine `spec.md` geändert, bleibt sie, wie sie ist, und das Ergebnis sagt
 * `changed`. Ein Feature ohne `spec.md` bekommt eine mit Titel, Beschreibung
 * und Epic; beim Entfernen gibt es dort nichts zu tun. Ein Fehler bei einem
 * Feature hält die anderen nicht auf.
 */
export async function assignEpic(
  environmentPath: string,
  config: WorkflowConfig,
  input: { epic: string; features: readonly { feature: string; hash: string }[] },
  language: Language
): Promise<EpicAssignment[]> {
  const { features } = await readWorkflow(environmentPath, config.root)
  const results: EpicAssignment[] = []
  for (const { feature: id, hash } of input.features) {
    results.push({ feature: id, result: await assignEpicTo(environmentPath, features.find((one) => one.id === id), hash, input.epic, language) })
  }
  return results
}

async function assignEpicTo(
  environmentPath: string,
  feature: Feature | undefined,
  hash: string,
  epic: string,
  language: Language
): Promise<FeatureEditResult> {
  if (!feature) return { kind: 'refused', reason: 'gone' }
  if (typeof (await environmentFilesPort().kind(environmentPath, feature.path)) === 'object') return { kind: 'refused', reason: 'outside' }
  return writeFeatureSpec(environmentPath, joinPath(feature.path, 'spec.md'), hash, (current) => {
    if (current !== undefined) return setSpecEpic(current, epic || undefined)
    return epic ? featureSpecMarkdown({ title: feature.title, description: feature.description, epic, ticketsHeading: fileHeadings[language].tickets }) : undefined
  })
}
