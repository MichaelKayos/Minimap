/**
 * Der Plan eines Imports fremder Anforderungen (Spec anforderungen-importieren,
 * Entscheidungen 2 bis 7 und 10): aus den Quelldateien und der Zuordnung die
 * Epics, Features und Tickets, die entstehen würden, ohne zu schreiben. Jede
 * Datei bekommt genau einen Ausgang (`ImportOutcome`); die Zähler zählen die
 * Ausgänge, ihre Summe ist die Zahl der Dateien. Nichts fällt still weg.
 * Die Formen stehen in `plan-model.ts`.
 */
import * as v from 'valibot'
import { MAX_EPIC_TITLE, MAX_EPICS } from '../config'
import { newEpicId } from '../epics'
import { folderSlug } from '../new-markdown'
import { freeFolder, WITHOUT_FEATURE_BUCKET } from './bucket'
import { epicAbove } from './hierarchy'
import { planLinkTargets } from './link-targets'
import { nameKey } from './links'
import { importMappingSchema, statusTarget } from './mapping'
import { placeTickets } from './place'
import {
  type ImportExisting,
  type ImportOutcome,
  type ImportPlanArgs,
  type ImportPlanInput,
  type PlannedEpic,
  type PlannedFeature,
  type PlannedImport
} from './plan-model'
import { Sources } from './plan-sources'
import { readImportEntries, type ImportEntry } from './source'

/** Der Titel eines Epics, so lang, wie die Workflow-Konfiguration ihn nimmt. */
const epicTitle = (title: string): string => title.slice(0, MAX_EPIC_TITLE).trim()

type KnownEpic = { id: string; title: string }

/** Ein Epic aus einer Quelldatei: das vorhandene mit gleicher ID oder gleichem Titel, sonst ein neues mit freier ID. */
function epicFor(sources: Sources, entry: ImportEntry, title: string, same: KnownEpic | undefined, known: KnownEpic[]) {
  if (same) return { id: same.id, title: same.title, description: '', isNew: false, sourcePaths: [] }
  const id = newEpicId(
    title,
    known.map((one) => one.id)
  )
  known.push({ id, title })
  return {
    id,
    title,
    description: sources.text(entry, sources.mapping.fields.description),
    isNew: true,
    sourcePaths: []
  }
}

/** Mehr neue Epics, als die Konfiguration noch nimmt: Die übrigen entstehen nicht, ihre Features stehen ohne Epic. */
function withoutOverflow(epics: PlannedEpic[], idOf: Map<ImportEntry, string>, existing: ImportExisting) {
  const room = Math.max(0, MAX_EPICS - existing.epics.length)
  const overflow = new Set(epics.filter(({ isNew }) => isNew).slice(room))
  const lost = new Set([...overflow].map(({ id }) => id))
  for (const [entry, id] of idOf) if (lost.has(id)) idOf.delete(entry)
  return { epics: epics.filter((epic) => !overflow.has(epic)), overflowEpics: [...overflow], idOf }
}

/**
 * Die Epics: wiederverwendet bei gleicher ID oder gleichem Titel, sonst mit
 * neuer ID. Ein schon importiertes Epic entsteht nicht noch einmal, gibt aber
 * seine ID an die Features darunter.
 */
function planEpics(
  sources: Sources,
  existing: ImportExisting
): { epics: PlannedEpic[]; overflowEpics: PlannedEpic[]; idOf: Map<ImportEntry, string> } {
  const epics: PlannedEpic[] = []
  const idOf = new Map<ImportEntry, string>()
  const known: KnownEpic[] = existing.epics.map(({ id, title }) => ({ id, title }))
  for (const entry of sources.ofLevel('epic', true)) {
    const title = epicTitle(sources.title(entry))
    const slug = folderSlug(title) || 'epic'
    const same = known.find((one) => one.id === slug || nameKey(one.title) === nameKey(title))
    if (sources.imported(entry)) {
      if (same) idOf.set(entry, same.id)
      continue
    }
    sources.settle(entry, 'epic')
    let epic = epics.find((one) => one.id === same?.id)
    if (!epic) {
      epic = epicFor(sources, entry, title, same, known)
      epics.push(epic)
    }
    epic.sourcePaths.push(entry.path)
    idOf.set(entry, epic.id)
  }
  return withoutOverflow(epics, idOf, existing)
}

/** Ein Ordner eines früheren Imports, in den neue Tickets kommen. */
const existingFeature = (folder: string, title: string): PlannedFeature => ({
  folder,
  title,
  description: '',
  sunset: false,
  existing: true,
  tickets: []
})

/**
 * Die Features: neue mit freiem Ordner, schon importierte mit ihrem
 * vorhandenen Ordner (nur als Ziel ihrer neuen Tickets).
 */
function planFeatures(sources: Sources, existing: ImportExisting, idOf: ReadonlyMap<ImportEntry, string>) {
  const used = new Set(existing.featureFolders.map((folder) => folder.toLowerCase()))
  const featureOf = new Map<ImportEntry, PlannedFeature>()
  const features: PlannedFeature[] = []
  const earlier = new Map<string, PlannedFeature>()
  for (const entry of sources.ofLevel('feature', true)) {
    const title = sources.title(entry)
    if (sources.imported(entry)) {
      const place = sources.place(entry)
      if (place?.number !== undefined || !place) continue
      const feature = earlier.get(place.folder) ?? existingFeature(place.folder, title)
      earlier.set(place.folder, feature)
      featureOf.set(entry, feature)
      continue
    }
    sources.settle(entry, 'feature')
    const epicEntry = epicAbove(entry, sources.parentOf, sources.levelOf)
    const folder = freeFolder(title, used)
    used.add(folder)
    const feature: PlannedFeature = {
      folder,
      title,
      description: sources.text(entry, sources.mapping.fields.description),
      epic: epicEntry ? idOf.get(epicEntry) : undefined,
      sunset: statusTarget(sources.mapping, sources.text(entry, sources.mapping.fields.status)) === 'wontfix',
      ...sources.source(entry),
      tickets: []
    }
    featureOf.set(entry, feature)
    features.push(feature)
  }
  return { features, earlier, featureOf, used }
}

function countOutcomes(outcomes: readonly { outcome: ImportOutcome }[]): Record<ImportOutcome, number> {
  const counts: Record<ImportOutcome, number> = {
    epic: 0,
    feature: 0,
    ticket: 0,
    'without-feature': 0,
    'parent-not-found': 0,
    'duplicate-name': 0,
    skipped: 0,
    'invalid-frontmatter': 0,
    'already-imported': 0
  }
  for (const { outcome } of outcomes) counts[outcome]++
  return counts
}

/** Rechnet den Plan, ohne zu schreiben. Ein Ergebnis mit `reason`, nie eine Ausnahme. */
export function planImport(input: ImportPlanInput): PlannedImport {
  return planEntries(readImportEntries(input.files), input)
}

/** Der Plan auf schon gelesenen Dateien (`importSession`), nach Pfad sortiert. */
export function planEntries(entries: readonly ImportEntry[], input: ImportPlanArgs): PlannedImport {
  // Weiter mit der geprüften Zuordnung: Feldnamen ohne Leerraum außen.
  const checked = v.safeParse(importMappingSchema, input.mapping)
  if (!checked.success) return { reason: 'invalid-mapping' }
  if (!entries.length) return { reason: 'no-files' }
  const { existing } = input
  const sources = new Sources(entries, checked.output, existing)
  const { epics, overflowEpics, idOf } = planEpics(sources, existing)
  const { features, earlier, featureOf, used } = planFeatures(sources, existing, idOf)
  const earlierRest = existing.withoutFeatureFolder
  const rest: PlannedFeature = {
    ...(earlierRest
      ? existingFeature(earlierRest, input.labels.withoutFeature)
      : { folder: '', title: input.labels.withoutFeature, description: '', sunset: false, tickets: [] }),
    bucket: WITHOUT_FEATURE_BUCKET
  }
  placeTickets(sources, featureOf, rest, existing)
  // Vorhandene Ordner nur, wenn neue Tickets hineinkommen; nach den neuen Features.
  features.push(...[...earlier.values()].filter((feature) => feature.tickets.length))
  if (rest.tickets.length) {
    if (!rest.existing) rest.folder = freeFolder(rest.title, used)
    features.push(rest)
  }
  const outcomes = sources.entries.map((entry) => ({
    path: entry.path,
    outcome: sources.outcome.get(entry) ?? 'skipped'
  }))
  return { epics, overflowEpics, features, counts: countOutcomes(outcomes), outcomes, links: planLinkTargets(sources) }
}
