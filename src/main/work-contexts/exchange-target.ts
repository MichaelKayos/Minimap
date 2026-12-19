/**
 * Ziel und Datei einer Austauschfassung (Tickets 67, 68): die zugeordnete Arbeitskopie, wenn sie heute
 * derselbe Ordner desselben Repositorys ist, die Datei `.minimap/contexts/<id>.md` darin ohne Verweis und
 * was mit einer vorhandenen Datei geschehen darf. Export und Import binden dasselbe Ziel.
 */
import * as v from 'valibot'
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { textDigest } from '../../shared/work-contexts/base-context'
import { baseState, type BaseState, type ExchangeMaterial } from '../../shared/work-contexts/exchange'
import { EXCHANGE_FOLDER, exchangeFileName } from '../../shared/work-contexts/exchange-format'
import type { WorkContextAccess } from '../../shared/work-contexts/model'
import type { EnvironmentFiles, Resolved, TextVersion } from '../ports/environment-files'
import type { WorkContextStore } from '../ports/work-context-store'
import { checkoutFacts, type FactFiles } from './checkout-facts'

export type ExchangeFiles = Pick<EnvironmentFiles, 'readText' | 'update' | 'makeFolder' | 'resolve'>
export type Refusal = Exclude<WorkContextAccess<never>, { value: never }>
export type Project = { projectId: string; facts: { anchor: string } }

/** Ein Pfad, den eben das Dateisystem lieferte (`realPath` der Arbeitskopie), als Marke. */
const rootSchema = v.pipe(v.string(), v.nonEmpty(), v.brand('AbsolutePath'))
export const FOLDER = childEntry(ROOT_ENTRY, ...EXCHANGE_FOLDER)

/** Das Ziel ohne Verweis: eine Datei, ihr Fehlen oder ein noch fehlender Ordner; sonst `link`. */
type TargetKey = { kind: 'file' | 'none'; path: string } | { kind: 'folder-missing' } | { kind: 'link' }
export function keyOf(resolved: Resolved): TargetKey {
  if (resolved.kind === 'entry')
    return resolved.target === resolved.path ? { kind: 'file', path: resolved.path } : { kind: 'link' }
  if (resolved.kind === 'absent') return { kind: 'none', path: resolved.path }
  if (resolved.kind === 'unreachable' && resolved.reason === 'missing') return { kind: 'folder-missing' }
  return { kind: 'link' }
}
/** Ob das Ziel unmittelbar vor dem Ersetzen noch das der Vorschau ist; einen fehlenden Ordner legte der Dienst an. */
export function fits(before: TargetKey, now: TargetKey): boolean {
  if (before.kind === 'folder-missing') return now.kind === 'none'
  return 'path' in before && now.kind === before.kind && now.path === before.path
}

export interface Target {
  root: AbsolutePath
  entry: EntryPath
  key: TargetKey
  digest: string
}

/** Die zugeordnete Arbeitskopie, wenn sie heute derselbe Ordner desselben Repositorys ist. */
async function targetOf(
  store: WorkContextStore,
  factFiles: FactFiles,
  project: Project,
  id: string,
  checkoutId: string,
  io: ExchangeFiles
): Promise<Target | Refusal> {
  const pairs = await store.assignments(project.projectId)
  if (!('value' in pairs)) return pairs
  const pair = pairs.value.find((item) => item.contextId === id && item.checkoutId === checkoutId)
  if (!pair) return { reason: 'not-found' }
  const facts = await checkoutFacts(pair.path, factFiles)
  if (!facts || facts.kind === 'unreadable' || facts.folder !== pair.folder || facts.anchor !== project.facts.anchor)
    return { reason: 'unavailable' }
  const root = v.parse(rootSchema, facts.path)
  const entry = childEntry(FOLDER, exchangeFileName(id))
  if (!entry) return { reason: 'invalid' }
  const key = keyOf(await io.resolve(root, entry))
  // Ob die Datei da ist, gehört zur Datei, nicht zum Ziel: Eine gelöschte Datei ergibt `file`, nicht `target`.
  const place = key.kind === 'file' || key.kind === 'none' ? { kind: 'plain', path: key.path } : key
  return { root, entry, key, digest: textDigest(JSON.stringify([checkoutId, facts.folder, place])) }
}

/** Die Datei am Ziel und was mit ihr geschehen darf; ein Verweis oder eine unlesbare Datei bleibt geschützt. */
export async function fileOf(
  target: Target,
  material: ExchangeMaterial,
  io: ExchangeFiles
): Promise<{ file: TextVersion | undefined; base: BaseState }> {
  const read = target.key.kind === 'file' ? await io.readText(target.root, target.entry) : undefined
  const file = read && 'text' in read ? read : undefined
  const foreign = target.key.kind === 'link' || (read !== undefined && !file)
  const base: BaseState = foreign ? { kind: 'protected', cause: 'foreign' } : baseState(material.record, file)
  return { file, base }
}

/** Was eine Austauschfassung im Ordner braucht: Bestand, Dateien und das Projekt des Ordners. */
interface TargetDeps {
  store: WorkContextStore
  factFiles: FactFiles
  files: ExchangeFiles | undefined
  projectOf: (environment: string) => Promise<Project | Refusal>
}

/** Projekt, Ziel und Dateizugang einer Austauschfassung im Ordner. */
export type Located = { project: Project; target: Target; io: ExchangeFiles }

/** Projekt und Ziel einer Austauschfassung im Ordner; ohne Dateizugang `unavailable`. */
export async function projectTarget(
  deps: TargetDeps,
  environment: string,
  id: string,
  checkoutId: string
): Promise<Located | Refusal> {
  const io = deps.files
  if (!io) return { reason: 'unavailable' }
  const project = await deps.projectOf(environment)
  if ('reason' in project) return project
  const target = await targetOf(deps.store, deps.factFiles, project, id, checkoutId, io)
  return 'reason' in target ? target : { project, target, io }
}
