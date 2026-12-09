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
import { environmentFiles as files, sha256OfText } from '../adapters/node-files/text-files'
import { readText, readWorkflow, resolveRoot } from './read'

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
  return (await files.resolveEntry(environmentPath, relative))?.target
}

/**
 * Prüft eine Referenz: ein relativer Pfad, der auch nach dem Auflösen von
 * Verweisen in der Umgebung liegt. Fehlen darf die Datei. Siehe
 * `EnvironmentFiles.checkReference`.
 */
export const checkReference = (environmentPath: string, path: string): Promise<string | undefined> =>
  files.checkReference(environmentPath, path)

/** Die Namen in einem Ordner. Wirft, wenn er sich nicht lesen lässt. */
const namesIn = async (folder: string): Promise<string[]> => (await files.readDir(folder)).map(({ name }) => name)

/** Ist das Feature eingestellt (`Status: sunset` in `spec.md`)? */
async function isFeatureSunset(environmentPath: string, config: WorkflowConfig, feature: string): Promise<boolean> {
  const spec = await files.resolveEntry(environmentPath, joinPath(config.root, feature, 'spec.md'))
  return !!spec?.target && featureInfo(feature, await readText(spec.target)).sunset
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

  const facts = await gatherFacts(environmentPath, config, ticket, change)
  const applied = applyTicketChange(ticket, text, change, facts, config, language)
  if ('refused' in applied) return { kind: 'refused', reason: applied.refused }
  if (applied.text === text) return { kind: 'saved', ticket }

  try {
    if ((await files.writeText(target, applied.text, { sha256: hash })) !== 'saved') {
      const current = await readText(target)
      const changed = current === undefined ? undefined : readTicket(path, current, sha256OfText(current))
      return { kind: 'changed', ticket: changed }
    }
    return { kind: 'saved', ticket: readTicket(path, applied.text, sha256OfText(applied.text))! }
  } catch (error) {
    return { kind: 'failed', message: message(error) }
  }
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
  const featureFolder = await files.resolveEntry(environmentPath, joinPath(config.root, input.feature))
  if (!featureFolder?.target) return { kind: 'invalid', reason: 'root' }
  // Ein eingestelltes Feature bekommt keine neue Arbeit.
  if (featureInfo(input.feature, await readText(join(featureFolder.target, 'spec.md'))).sunset) return { kind: 'invalid', reason: 'sunset' }
  const issues = join(featureFolder.target, 'issues')
  const created: string[] = []
  try {
    if ((await files.makeFolder(issues)) === 'created') created.push(joinPath(config.root, input.feature, 'issues'))
  } catch (error) {
    return { kind: 'failed', message: message(error), created }
  }
  return serially(issues, () => writeNewTicket(config, input, issues, created, language))
}

/** Legt `issues/assets` an, wenn es fehlt. Die Fehlermeldung, wenn es nicht geht oder dort kein Ordner ist. */
async function prepareAssets(assets: string, relative: string, created: string[]): Promise<string | undefined> {
  try {
    if ((await files.makeFolder(assets)) === 'created') created.push(relative)
  } catch (error) {
    return message(error)
  }
  // Ein Verweis an dieser Stelle könnte nach draußen führen.
  const stats = await files.stat(assets, { follow: false }).catch(() => undefined)
  return stats?.kind === 'folder' ? undefined : `${TICKET_ASSETS}: ENOTDIR`
}

/** Die vergebenen Nummern in `issues/` und, wenn es Bilder gibt, in `issues/assets`. */
async function usedNumbers(issues: string, assets: string | undefined): Promise<string[]> {
  const names = await namesIn(issues)
  const all = assets ? [...names, ...(await namesIn(assets))] : names
  return all.map((name) => ISSUE_FILE.exec(name)?.[1] ?? /^(\d+)-/.exec(name)?.[1] ?? '0')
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
  const rollBack = (): Promise<unknown> => Promise.all(written.map((file) => files.remove(file).catch(() => undefined)))
  try {
    for (const { file, data } of images) {
      if ((await files.createExclusive(file, data)) === 'exists') {
        await rollBack()
        return 'taken'
      }
      written.push(file)
    }
    if ((await files.createExclusive(ticket, text)) === 'created') return 'written'
    await rollBack()
    return 'taken'
  } catch (error) {
    await rollBack()
    throw error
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
  const names = await namesIn(issues).catch(() => undefined)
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

  try {
    await writeFeatureFiles(target, folder, input, created, language)
    return { kind: 'created', path: folder, ticket: await firstTicket(environmentPath, config, input.slug, join(target, 'issues'), language, input.startSession ?? config.featureSession) }
  } catch (error) {
    return { kind: 'failed', message: message(error), created }
  }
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
    await files.makeFolder(join(environmentPath, ...rootPath.split('/')), { parents: true })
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
    const taken = (await namesIn(rootPath)).some((name) => name.toLowerCase() === input.slug)
    if (!taken) {
      if ((await files.makeFolder(join(rootPath, input.slug))) === 'exists') return { kind: 'exists', path: folder }
      created.push(folder)
      return undefined
    }
    if (!input.complete || !(await files.resolveEntry(environmentPath, folder))?.target) return { kind: 'exists', path: folder }
    return undefined
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return { kind: 'exists', path: folder }
    return { kind: 'failed', message: message(error), created }
  }
}

/** Schreibt `spec.md` und legt `issues/` an. Mit `complete` bleibt eine vorhandene `spec.md` stehen. */
async function writeFeatureFiles(target: string, folder: string, input: NewFeature, created: string[], language: Language): Promise<void> {
  const spec = featureSpecMarkdown({ title: input.title.trim(), description: input.description.trim(), epic: input.epic, ticketsHeading: fileHeadings[language].tickets })
  const specPath = join(target, 'spec.md')
  if ((await files.createExclusive(specPath, spec)) === 'created') created.push(joinPath(folder, 'spec.md'))
  else if (!input.complete) throw Object.assign(new Error(`EEXIST: ${joinPath(folder, 'spec.md')}`), { code: 'EEXIST' })
  else if (input.epic) await setExistingSpecEpic(specPath, input.epic)
  if ((await files.makeFolder(join(target, 'issues'))) === 'created') created.push(joinPath(folder, 'issues'))
}

/**
 * Beim Ergänzen eines Teilzustands: Das gewählte Epic kommt in die vorhandene
 * `spec.md`; nur die Zeile `epic:` ändert sich. Lesen und Schreiben liegen in
 * einem Abschnitt und das Schreiben ist an den gelesenen Stand gebunden; hat
 * sich die Datei dazwischen geändert, bleibt sie, und das Anlegen meldet es.
 */
async function setExistingSpecEpic(spec: string, epic: string): Promise<void> {
  await serially(spec, async () => {
    const current = await readText(spec)
    if (current === undefined) return
    const next = setSpecEpic(current, epic)
    if (next !== current && (await writeSpec(spec, current, next)) !== 'saved') throw new Error(`ECHANGED: ${spec}`)
  })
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
  const folder = (await files.resolveEntry(environmentPath, feature.path))?.target
  if (!folder) return { kind: 'refused', reason: 'outside' }
  return { feature, folder, tickets }
}

/**
 * Schreibt `spec.md` neu, aber nur, wenn sie noch `current` ist, oder legt sie
 * an, wenn es sie nicht gab. Sonst `'changed'`, und die Datei bleibt.
 */
async function writeSpec(spec: string, current: string | undefined, next: string): Promise<'saved' | 'changed'> {
  if (current === undefined) return (await files.createExclusive(spec, next)) === 'created' ? 'saved' : 'changed'
  return (await files.writeText(spec, next, { sha256: sha256OfText(current) })) === 'saved' ? 'saved' : 'changed'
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

/**
 * Setzt den Status in `spec.md` (`reason`: eingestellt, `undefined`: aktiv) und
 * legt eine fehlende an. Nur über den gelesenen Stand: Ändert sich die Datei
 * dazwischen, mit dem neuen Stand noch einmal, wie bei den Tickets.
 */
function writeSunsetSpec({ language, feature, folder }: SunsetContext, reason: string | undefined, done: number): Promise<SunsetResult> {
  const spec = join(folder, 'spec.md')
  return serially(spec, async (): Promise<SunsetResult> => {
    try {
      for (let attempt = 0; attempt < SUNSET_TRIES; attempt++) {
        const current = await readText(spec)
        const text = current ?? featureMarkdown(feature.title, feature.description, fileHeadings[language].tickets)
        const next = setSunset(text, reason)
        if (next === current || (await writeSpec(spec, current, next)) === 'saved') return { kind: 'saved', tickets: done }
      }
    } catch (error) {
      return { kind: 'failed', message: message(error), tickets: done }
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
  const { feature, folder } = found
  return writeFeatureSpec(join(folder, 'spec.md'), input.hash, (current) => {
    if (current === undefined) {
      return featureSpecMarkdown({ title: input.title, description: input.description.trim(), epic: input.epic, ticketsHeading: fileHeadings[language].tickets })
    }
    const edited = editFeatureSpec(current, { title: feature.title }, { title: input.title, description: input.description })
    return input.epic === undefined ? edited : setSpecEpic(edited, input.epic || undefined)
  })
}

/** Liest `spec.md`, prüft den Stand `hash` und schreibt, was `next` daraus macht; ohne Änderung (`undefined` oder gleicher Text) bleibt die Datei. */
function writeFeatureSpec(spec: string, hash: string, next: (current: string | undefined) => string | undefined): Promise<FeatureEditResult> {
  return serially(spec, async () => {
    const current = await readText(spec)
    if ((current === undefined ? '' : sha256OfText(current)) !== hash) return { kind: 'changed' as const }
    const text = next(current)
    if (text === undefined || text === current) return { kind: 'saved' as const }
    try {
      return { kind: await writeSpec(spec, current, text) }
    } catch (error) {
      return { kind: 'failed' as const, message: message(error) }
    }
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
  const folder = (await files.resolveEntry(environmentPath, feature.path))?.target
  if (!folder) return { kind: 'refused', reason: 'outside' }
  return writeFeatureSpec(join(folder, 'spec.md'), hash, (current) => {
    if (current !== undefined) return setSpecEpic(current, epic || undefined)
    return epic ? featureSpecMarkdown({ title: feature.title, description: feature.description, epic, ticketsHeading: fileHeadings[language].tickets }) : undefined
  })
}
