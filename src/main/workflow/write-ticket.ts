/**
 * Schreibt Tickets des Boards: ändern und anlegen (mit Bildern). Die
 * Warteschlange der Nummern steht in `board.ts`, das Lesen eines Eintrags in `entries.ts`.
 */
import { type AbsolutePath, childEntry, type EntryPath } from '../../shared/brands'
import { fileProblem, type FileProblem } from '../../shared/file-problem'
import type { Language } from '../../shared/i18n'
import {
  applyTicketChange,
  factsNeeded,
  type Change,
  type ChangeFacts,
  type NewTicket
} from '../../shared/workflow/apply-change'
import { featureInfo, folderSlug, readTicket } from '../../shared/workflow/markdown'
import {
  type CreateResult,
  type Ticket,
  type TicketChange,
  type TicketImage,
  type TicketWriteResult,
  type WorkflowConfig
} from '../../shared/workflow/model'
import { relativePath } from '../../shared/workflow/paths'
import { assetsFolder, imagesValid, isFolderName, newTicketFiles, ticketTarget } from '../../shared/workflow/write-plan'
import type { EnvironmentFiles, Refused } from '../ports/environment-files'
import { checkRoot } from './read'
import { queueKey, type BoardWrite } from './board'
import { checkReference, namesIn, readEntry, writeOutcome } from './entries'

/** So oft sucht die App eine freie Nummer, wenn gleichzeitig jemand anlegt. */
const CREATE_TRIES = 20

/** Ist das Feature eingestellt (`Status: sunset` in `spec.md`)? */
async function isFeatureSunset(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  config: WorkflowConfig,
  feature: string
): Promise<boolean> {
  const root = relativePath(config.root)
  const path = root && childEntry(root, feature, 'spec.md')
  const spec = path && (await readEntry(files, environmentPath, path))
  return !!spec && featureInfo(feature, spec.text).sunset
}

/** Holt die Fakten, die `change` braucht (`factsNeeded`). */
async function gatherFacts(
  { state, files, environmentPath, config }: BoardWrite,
  ticket: Ticket,
  change: Change
): Promise<ChangeFacts> {
  const needed = factsNeeded(change)
  const facts: ChangeFacts = {}
  if (needed.reference !== undefined)
    facts.reference = (await checkReference(files, environmentPath, needed.reference)) ?? null
  if (needed.board) facts.boardTickets = (await state.readWorkflow(files, environmentPath, config.root)).tickets
  if (needed.sunset) facts.featureSunset = await isFeatureSunset(files, environmentPath, config, ticket.feature)
  return facts
}

/**
 * Wendet `change` auf das Ticket an, wenn die Datei noch den Stand `hash` hat.
 * Geschrieben wird in eine Temp-Datei daneben, die dann die alte ersetzt.
 */
export async function updateTicket(
  write: BoardWrite,
  path: EntryPath,
  hash: string,
  change: TicketChange
): Promise<TicketWriteResult> {
  const entry = ticketTarget(write.config.root, path)
  if (!entry) return { kind: 'refused', reason: 'outside' }
  return writeTicket(write, entry, hash, change)
}

type TicketRefusal = Extract<TicketWriteResult, { kind: 'refused' }>['reason']

/**
 * Der Helfer für Tickets: ändert Frontmatter und Text des Tickets `path`
 * (relativ zur Umgebung, `ticketEntry`) mit `applyTicketChange`, in einem
 * Aufruf von `update`. `hash`: die Version, gegen die es schreibt; ohne gilt
 * der jeweils gelesene Stand, und ändert sich die Datei dazwischen, rechnet es
 * mit dem neuen noch einmal (Einstellen und Wiederbeleben).
 */
export async function writeTicket(
  write: BoardWrite,
  path: EntryPath,
  hash: string | undefined,
  change: Change
): Promise<TicketWriteResult> {
  const { files, environmentPath, config, language } = write
  let refused: TicketRefusal | undefined
  const result = await files.update(
    environmentPath,
    path,
    async (text, version) => {
      const ticket = readTicket(path, text, version)
      if (!ticket) {
        refused = 'outside'
        return undefined
      }
      const facts = await gatherFacts(write, ticket, change)
      const applied = applyTicketChange(ticket, text, change, facts, config, language)
      refused = 'refused' in applied ? applied.refused : undefined
      return 'text' in applied ? applied.text : undefined
    },
    hash === undefined ? {} : { expect: { version: hash } }
  )
  if (refused) return { kind: 'refused', reason: refused }
  const outcome = writeOutcome(result, path)
  switch (outcome.kind) {
    case 'saved':
      return { kind: 'saved', ticket: readTicket(path, outcome.text, outcome.version)! }
    case 'changed':
    case 'exists': {
      const current = await readEntry(files, environmentPath, path)
      return { kind: 'changed', ticket: current && readTicket(path, current.text, current.version) }
    }
    case 'refused':
      return { kind: 'refused', reason: 'outside' }
    case 'failed':
      return outcome
  }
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
export async function createTicket(write: BoardWrite, input: NewTicket): Promise<CreateResult> {
  const { state, files, environmentPath, config, language } = write
  if (!isFolderName(input.feature) || !input.title.trim()) return { kind: 'invalid', reason: 'name' }
  if (!imagesValid(input)) return { kind: 'invalid', reason: 'image' }
  const root = await checkRoot(files, environmentPath, config.root)
  if ('problem' in root) return { kind: 'invalid', reason: 'root' }
  const feature = childEntry(root.root, input.feature)
  if (feature === undefined) return { kind: 'invalid', reason: 'name' }
  if (typeof (await files.kind(environmentPath, feature)) === 'object') return { kind: 'invalid', reason: 'root' }
  // Ein eingestelltes Feature bekommt keine neue Arbeit.
  if (await isFeatureSunset(files, environmentPath, config, input.feature)) return { kind: 'invalid', reason: 'sunset' }
  const issues = childEntry(feature, 'issues')
  const created: string[] = []
  const made = await files.makeFolder(environmentPath, issues)
  if (typeof made === 'object') return { kind: 'failed', ...fileProblem(made.reason, issues), created }
  if (made === 'created') created.push(issues)
  return state.serially(queueKey(environmentPath, issues), () =>
    writeNewTicket(files, environmentPath, input, issues, created, language)
  )
}

/** Legt `issues/assets` an, wenn es fehlt. Warum nicht, wenn es nicht geht oder dort kein Ordner ist. */
async function prepareAssets(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  assets: EntryPath,
  created: string[]
): Promise<FileProblem | undefined> {
  const made = await files.makeFolder(environmentPath, assets)
  if (typeof made === 'object') return fileProblem(made.reason, assets)
  if (made === 'created') created.push(assets)
  // Ein Verweis an dieser Stelle könnte nach draußen führen.
  return (await files.kind(environmentPath, assets, { follow: false })) === 'folder'
    ? undefined
    : fileProblem('not-a-file', assets)
}

/** Die Namen in `issues/` und, wenn es Bilder gibt, in `issues/assets`. */
async function namesFor(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  issues: EntryPath,
  assets: EntryPath | undefined
): Promise<{ issues: string[]; assets: string[] } | Refused> {
  const names = await namesIn(files, environmentPath, issues)
  if (!Array.isArray(names)) return names
  const more = assets ? await namesIn(files, environmentPath, assets) : []
  return Array.isArray(more) ? { issues: names, assets: more } : more
}

/**
 * Schreibt erst die Bilder, dann das Ticket, alle mit `wx`. `taken`, wenn
 * einer der Namen schon vergeben ist; sonst bei einem Fehler dessen Meldung.
 * Ohne Ticket keine Bilder: Was schon geschrieben ist, geht wieder.
 */
async function writeTicketFiles(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  ticket: EntryPath,
  text: string,
  images: readonly { file: EntryPath; data: TicketImage['data'] }[]
): Promise<'written' | 'taken' | { problem: FileProblem }> {
  const written: EntryPath[] = []
  const rollBack = (): Promise<unknown> => Promise.all(written.map((file) => files.remove(environmentPath, file)))
  for (const { file, data } of [...images, { file: ticket, data: text }]) {
    const made = await files.createExclusive(environmentPath, file, data)
    if ('reason' in made) {
      await rollBack()
      return made.reason === 'exists' ? 'taken' : { problem: fileProblem(made.reason, file) }
    }
    written.push(file)
  }
  return 'written'
}

/** `issues`: der Ordner des Features, relativ zur Umgebung. */
async function writeNewTicket(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  input: NewTicket,
  issues: EntryPath,
  created: string[],
  language: Language
): Promise<CreateResult> {
  const slug = folderSlug(input.title) || 'ticket'
  const assets = assetsFolder(issues, input)
  const failed = (problem: FileProblem): CreateResult => ({ kind: 'failed', ...problem, created })
  const assetsProblem = assets && (await prepareAssets(files, environmentPath, assets, created))
  if (assetsProblem) return failed(assetsProblem)
  for (let attempt = 0; attempt < CREATE_TRIES; attempt++) {
    const names = await namesFor(files, environmentPath, issues, assets)
    if (!('issues' in names)) return failed(fileProblem(names.reason, issues))
    const ticket = newTicketFiles(input, slug, issues, assets, names, language)
    if (ticket === undefined) return { kind: 'invalid', reason: 'name' }
    const result = await writeTicketFiles(files, environmentPath, ticket.path, ticket.text, ticket.images)
    if (result === 'written') return { kind: 'created', path: ticket.path }
    if (result !== 'taken') return failed(result.problem)
  }
  return failed(fileProblem('exists', issues))
}
