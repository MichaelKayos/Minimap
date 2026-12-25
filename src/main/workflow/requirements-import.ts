/**
 * Import fremder Anforderungen in den Basisordner (Spec
 * `.scratch/workflow-board/specs/anforderungen-importieren.md`, Entscheidungen 1,
 * 8 und 10): den Bestand für den Plan lesen und den Plan schreiben. Geschrieben
 * wird nur über den Datei-Port der Umgebung und nur neue Dateien
 * (`makeFolder`, `createExclusive`); die Quelle berührt dieses Modul nie. Eine
 * gescheiterte Datei bricht nicht ab, sie steht mit Grund im Ergebnis.
 */
import { childEntry, type EntryPath } from '../../shared/brands'
import { fileProblem, type FileProblem, type FileReason } from '../../shared/file-problem'
import { MAX_EPIC_DESCRIPTION } from '../../shared/workflow/config'
import type { WorkflowEpic } from '../../shared/workflow/model'
import { ISSUE_FILE } from '../../shared/workflow/markdown'
import { relativePath } from '../../shared/workflow/paths'
import { resolveLinkTargets } from '../../shared/workflow/import/link-targets'
import type { LinkTargets } from '../../shared/workflow/import/rewrite-links'
import { renumberTickets } from '../../shared/workflow/import/place'
import type { ImportPlan, PlannedFeature } from '../../shared/workflow/import/plan-model'
import {
  importedSpecMarkdown,
  importedTicketFile,
  importedTicketMarkdown,
  type ImportFileLabels
} from '../../shared/workflow/import/render'
import { queueKey, type BoardWrite } from './board'
import type { SavedEpics } from './import-epics'
import { namesIn } from './entries'
import { ensureWithoutFeature } from './without-feature'
import { ensureRoot } from './write-feature'

/** Ein Epic ohne Platz in der Konfiguration (`MAX_EPICS`); `entry`: sein Titel. */
interface EpicOverflow {
  reason: 'too-many-epics'
  entry: string
}

/** Was ein Import angelegt hat und was nicht, je Datei relativ zur Umgebung; dazu die IDs der neuen Epics. */
interface ImportWriteResult {
  epics: string[]
  created: string[]
  failed: (FileProblem | EpicOverflow)[]
}

interface ImportWriteHooks {
  /**
   * Legt die neuen Epics in der Workflow-Konfiguration an: die IDs der
   * angelegten und der ohne Platz (`MAX_EPICS`), oder ein Problem, wenn es nicht ging.
   */
  saveEpics(epics: readonly WorkflowEpic[]): Promise<SavedEpics | FileProblem>
  /** Nach jeder Datei (`spec.md`, Ticket): so viele von allen sind erledigt, angelegt oder gescheitert. */
  progress(done: number, total: number): void
}

/** Zählt erledigte Dateien und sammelt das Ergebnis. */
class Tally {
  readonly result: ImportWriteResult = { epics: [], created: [], failed: [] }
  private done = 0
  private readonly total: number
  private readonly progress: ImportWriteHooks['progress']

  constructor(total: number, progress: ImportWriteHooks['progress']) {
    this.total = total
    this.progress = progress
  }

  created(entry: string): void {
    this.result.created.push(entry)
    this.progress(++this.done, this.total)
  }

  /** Eine Datei, die der Plan anlegen wollte und die es inzwischen gibt. */
  present(): void {
    this.progress(++this.done, this.total)
  }

  failed(reason: FileReason, entry: string): void {
    this.result.failed.push(fileProblem(reason, entry))
    this.progress(++this.done, this.total)
  }

  /** Jede Datei eines Features scheitert mit `reason`; `at`: sein Ordner. */
  featureFailed(feature: PlannedFeature, reason: FileReason, at: string): void {
    if (!feature.existing) this.failed(reason, `${at}/spec.md`)
    for (const ticket of feature.tickets) this.failed(reason, `${at}/issues/${importedTicketFile(ticket)}`)
  }
}

const reasonOf = (made: 'created' | 'exists' | { reason: FileReason }): FileReason | undefined =>
  made === 'created' ? undefined : made === 'exists' ? 'exists' : made.reason

/** Die vergebenen Ticketnummern in `issues/`. */
async function usedNumbers(write: BoardWrite, issues: EntryPath): Promise<number[]> {
  const names = await namesIn(write.files, write.environmentPath, issues)
  return (Array.isArray(names) ? names : []).flatMap((name) => {
    const number = ISSUE_FILE.exec(name)?.[1]
    return number === undefined ? [] : [Number(number)]
  })
}

/**
 * Der Plan mit den Nummern, die beim Schreiben gelten: Ist in `issues/` eine
 * vergeben, rücken die Tickets nach. So zeigen Verweise (Ticket 63) auf die
 * geschriebenen Dateien, auch über Features hinweg.
 */
async function settleNumbers(write: BoardWrite, root: EntryPath, plan: ImportPlan): Promise<ImportPlan> {
  const features = await Promise.all(
    plan.features.map(async (feature) => {
      const folder = feature.tickets.length ? childEntry(root, feature.folder) : undefined
      const issues = folder && childEntry(folder, 'issues')
      if (issues === undefined) return feature
      return { ...feature, tickets: renumberTickets(feature.tickets, await usedNumbers(write, issues)) }
    })
  )
  return { ...plan, features }
}

/**
 * Der Plan mit dem Feature „Ohne Feature“ als vorhandenem Ordner: Fehlt er, entsteht er hier, auf demselben Weg wie bei
 * einem Ticket ohne Feature (`ensureWithoutFeature`). Scheitert das, fallen seine Tickets mit dem Grund weg.
 */
async function settleBucket(write: BoardWrite, root: EntryPath, plan: ImportPlan, tally: Tally): Promise<ImportPlan> {
  const bucket = plan.features.find((feature) => feature.bucket && !feature.existing)
  if (!bucket) return plan
  const others = plan.features.filter((feature) => feature !== bucket)
  const created: string[] = []
  const reserved = others.map(({ folder }) => folder)
  const ensured = await ensureWithoutFeature(write, root, created, reserved)
  if ('reason' in ensured) {
    tally.featureFailed(bucket, ensured.reason, `${root}/${bucket.folder}`)
    return { ...plan, features: others }
  }
  const spec = created.at(-1)
  if (spec === undefined) tally.present()
  else tally.created(spec)
  return { ...plan, features: [...others, { ...bucket, folder: ensured.folder, existing: true }] }
}

/**
 * Die Tickets eines Features in `issues/`. Die Nummern werden innerhalb der
 * Warteschlange des Ordners geprüft: Ist eine inzwischen vergeben, rücken alle
 * nach (`renumberTickets`), „Teil von“ mit.
 */
async function writeTickets(
  write: BoardWrite,
  feature: PlannedFeature,
  issues: EntryPath,
  labels: ImportFileLabels,
  links: LinkTargets,
  tally: Tally
): Promise<void> {
  const { files, environmentPath, state } = write
  await state.serially(queueKey(environmentPath, issues), async () => {
    for (const ticket of renumberTickets(feature.tickets, await usedNumbers(write, issues))) {
      const entry = childEntry(issues, importedTicketFile(ticket))
      if (entry === undefined) {
        tally.failed('failed', `${issues}/${importedTicketFile(ticket)}`)
        continue
      }
      const made = await files.createExclusive(
        environmentPath,
        entry,
        importedTicketMarkdown(ticket, labels, { folder: feature.folder, links })
      )
      if ('reason' in made) tally.failed(made.reason, entry)
      else tally.created(entry)
    }
  })
}

/** Ein Feature: Ordner und `spec.md`, wenn es neu ist, dann `issues/` und die Tickets. */
async function writeFeature(
  write: BoardWrite,
  root: EntryPath,
  feature: PlannedFeature,
  labels: ImportFileLabels,
  links: LinkTargets,
  tally: Tally
): Promise<void> {
  const { files, environmentPath } = write
  const folder = childEntry(root, feature.folder)
  if (folder === undefined) return tally.featureFailed(feature, 'failed', `${root}/${feature.folder}`)
  if (!feature.existing) {
    // Ein Ordner, den es inzwischen gibt, bleibt unberührt.
    const refused = reasonOf(await files.makeFolder(environmentPath, folder))
    if (refused) return tally.featureFailed(feature, refused, folder)
    const spec = childEntry(folder, 'spec.md')
    const made = await files.createExclusive(environmentPath, spec, importedSpecMarkdown(feature, labels, links))
    if ('reason' in made) tally.failed(made.reason, spec)
    else tally.created(spec)
  }
  if (!feature.tickets.length) return
  const issues = childEntry(folder, 'issues')
  const made = await files.makeFolder(environmentPath, issues)
  if (typeof made === 'object') {
    for (const ticket of feature.tickets) tally.failed(made.reason, `${issues}/${importedTicketFile(ticket)}`)
    return
  }
  await writeTickets(write, feature, issues, labels, links, tally)
}

/** Die neuen Epics für die Konfiguration: die Beschreibung ein Satz ohne Umbrüche, so lang, wie die Konfiguration ihn liest. */
const freshEpics = (plan: ImportPlan): WorkflowEpic[] =>
  plan.epics
    .filter(({ isNew }) => isNew)
    .map(({ id, title, description }) => ({
      id,
      title,
      features: [],
      description: description.replace(/\s+/g, ' ').trim().slice(0, MAX_EPIC_DESCRIPTION)
    }))

/**
 * Schreibt die neuen Epics in die Konfiguration und nennt die ohne Platz
 * (`too-many-epics`). Die Features darunter stehen ohne Epic statt mit einem,
 * das es nicht gibt. Scheitert die Konfiguration, entstehen die Features
 * trotzdem; ihr `epic:` zeigt dann auf kein Epic.
 */
async function writeEpics(plan: ImportPlan, hooks: ImportWriteHooks, tally: Tally): Promise<ImportPlan> {
  const epics = freshEpics(plan)
  const full = new Set(plan.overflowEpics.map(({ id }) => id))
  const saved = epics.length ? await hooks.saveEpics(epics) : { added: [], full: [] }
  if ('reason' in saved) tally.result.failed.push(saved)
  else {
    tally.result.epics.push(...saved.added)
    for (const id of saved.full) full.add(id)
  }
  const titleOf = new Map([...plan.epics, ...plan.overflowEpics].map(({ id, title }) => [id, title]))
  for (const id of full) tally.result.failed.push({ reason: 'too-many-epics', entry: titleOf.get(id) ?? id })
  const features = plan.features.map((feature) =>
    feature.epic !== undefined && full.has(feature.epic) ? { ...feature, epic: undefined } : feature
  )
  return { ...plan, features }
}

/**
 * Schreibt den Plan: erst die neuen Epics, dann je Feature Ordner, `spec.md`
 * und Tickets. Fehlt der Basisordner, entsteht er (`ensureRoot`). Nie über
 * etwas Vorhandenes; ohne neue Epics bleibt die Konfiguration unberührt.
 */
export async function writeImport(
  write: BoardWrite,
  plan: ImportPlan,
  labels: ImportFileLabels,
  hooks: ImportWriteHooks
): Promise<ImportWriteResult> {
  const total = plan.features.reduce((sum, one) => sum + one.tickets.length + (one.existing ? 0 : 1), 0)
  const tally = new Tally(total, hooks.progress)
  const writable = await writeEpics(plan, hooks, tally)
  const root = relativePath(write.config.root)
  const refused = root === undefined ? undefined : await ensureRoot(write.files, write.environmentPath, root, [])
  if (root === undefined || refused) {
    // Kein Basisordner: ungültig oder nach draußen (`outside`), sonst der Grund des Datei-Ports.
    const reason: FileReason = refused?.kind === 'failed' ? refused.reason : 'outside'
    for (const feature of writable.features)
      tally.featureFailed(feature, reason, `${write.config.root}/${feature.folder}`)
    return tally.result
  }
  const settled = await settleNumbers(write, root, await settleBucket(write, root, writable, tally))
  const links = resolveLinkTargets(settled)
  for (const feature of settled.features) await writeFeature(write, root, feature, labels, links, tally)
  return tally.result
}
