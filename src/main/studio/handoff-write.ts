/**
 * Legt einen Auftrag an (design-studio/17, S7, S8): Prototyp und Rückmeldungen
 * liest es aus der `.minimap/studio/` des Fensters, gegen den gelesenen Stand
 * der Oberfläche (`version`), und friert sie in eine Datei im Arbeitsordner der
 * empfangenden Session ein, genau einmal und nie über eine vorhandene Datei
 * (`createExclusive`). Danach schreibt die App nicht mehr hinein (S8).
 */
import { childEntry, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import { designFileOf, referencedDesignSystem } from '../../shared/studio/design-system-link'
import {
  designReferencePath,
  handoffText,
  type HandoffApply,
  type HandoffItem,
  type HandoffWords
} from '../../shared/studio/handoff'
import { isStudioId } from '../../shared/studio/ids'
import type { StudioWriteReason } from '../../shared/studio/model'
import { readPrototypeText, type Prototype } from '../../shared/studio/prototype-file'
import type { EnvironmentFiles } from '../ports/environment-files'
import { readDesignSystem } from './design-systems-read'
import { readNoteText } from './note-file'
import { noteEntry } from './notes'
import { STUDIO_FOLDER } from '../../shared/studio/folder'
import { prototypeEntry } from './read'

const HANDOFFS_FOLDER = childEntry(STUDIO_FOLDER, 'handoffs')

/** Die Datei eines Auftrags; `undefined` für eine ID, die die App nicht schreibt. */
function handoffEntry(id: string): EntryPath | undefined {
  return isStudioId('ho', id) ? childEntry(HANDOFFS_FOLDER, `${id}.md`) : undefined
}

/**
 * Was die Oberfläche für den Auftrag gewählt hat: je Rückmeldung der gelesene
 * Stand und die Nummer von jetzt. Ein „Übernehmen“-Auftrag (`apply`,
 * design-systems/09) hat keine Rückmeldungen; seine Anweisung kommt aus dem
 * Katalog, `instruction` gilt dann nicht.
 */
export interface HandoffRequest {
  id: string
  prototype: string
  instruction: string
  items: { note: string; version: string; no: string }[]
  apply?: Omit<HandoffApply, 'applied'> | undefined
}

/**
 * Wo die Session arbeitet: ihr Ordner relativ zur Wurzel (`handoffPath`) und,
 * in einem Worktree, der Ordner des Fensters relativ zu ihrem Arbeitsordner (D33).
 */
interface HandoffPlace {
  cwdEntry: string
  windowFromCwd?: string | undefined
}

/** `changed`: Eine Rückmeldung hat inzwischen einen anderen Stand; `gone`: Prototyp oder Rückmeldung fehlt. */
type HandoffWrite = { ok: true } | Refused<StudioWriteReason>

async function prototypeOf(files: EnvironmentFiles, environment: AbsolutePath, id: string) {
  const entry = prototypeEntry(id)
  const read = entry ? await files.readText(environment, entry) : undefined
  if (!read || 'reason' in read) return undefined
  const parsed = readPrototypeText(read.text)
  return 'kind' in parsed && parsed.kind === 'ok' ? parsed.prototype : undefined
}

async function itemOf(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  prototype: string,
  { note, version, no }: HandoffRequest['items'][number]
): Promise<HandoffItem | Refused<'changed' | 'gone'>> {
  const entry = noteEntry(note)
  const read = entry ? await files.readText(environment, entry) : undefined
  if (!read || 'reason' in read) return { reason: 'gone' }
  if (read.version !== version) return { reason: 'changed' }
  const parsed = readNoteText(read.text)
  if ('reason' in parsed || parsed.kind !== 'ok' || parsed.note.prototype !== prototype) return { reason: 'gone' }
  return { no, note: parsed.note }
}

/**
 * Die Verweiszeile eines verknüpften Prototyps (D12, D33): seine `DESIGN.md`
 * im Ordner des Fensters, wie die Session sie findet; ohne Verknüpfung, für
 * die Datei eines Designsystems selbst oder ohne dessen Ordner keine.
 */
async function designFileFor(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  prototype: Prototype,
  place: HandoffPlace
): Promise<string | undefined> {
  const id = referencedDesignSystem(prototype)
  const system = id === undefined ? undefined : await readDesignSystem(files, environment, id)
  return system ? designReferencePath(designFileOf(system), place.cwdEntry, place.windowFromCwd) : undefined
}

/**
 * Friert den Auftrag ein. `environment`: der Ordner des Fensters (Quelle);
 * `workFolder`: der Arbeitsordner der Session (Ziel, Hauptordner oder
 * Worktree). Ein zweiter Aufruf mit derselben ID bekommt `exists`; mit `adopt`
 * nicht, wenn die vorhandene Datei genau den Text hat, der entstünde (ein voriger
 * Versuch legte sie an, sein Eintrag im Journal scheiterte).
 */
export async function freezeHandoff(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  workFolder: AbsolutePath,
  request: HandoffRequest,
  {
    createdAt,
    words,
    adopt = false,
    place = { cwdEntry: '' }
  }: { createdAt: string; words: HandoffWords; adopt?: boolean; place?: HandoffPlace }
): Promise<HandoffWrite> {
  const entry = handoffEntry(request.id)
  if (!entry) return { reason: 'invalid-fields' }
  const prototype = await prototypeOf(files, environment, request.prototype)
  if (!prototype) return { reason: 'gone' }
  const items: HandoffItem[] = []
  for (const wanted of request.items) {
    const item = await itemOf(files, environment, prototype.id, wanted)
    if ('reason' in item) return item
    items.push(item)
  }
  // Ein „Übernehmen“ gilt nur, solange der Prototyp noch mit diesem Designsystem verknüpft ist.
  if (request.apply && prototype.designSystem?.id !== request.apply.designSystem) return { reason: 'changed' }
  const designFile = await designFileFor(files, environment, prototype, place)
  if (request.apply && !designFile) return { reason: 'gone' }
  const { id, instruction } = request
  const apply = !!request.apply
  const text = handoffText({ id, prototype, createdAt, instruction, items, designFile, apply }, words)
  return writeOnce(files, workFolder, entry, text, adopt)
}

/** Schreibt die Datei genau einmal; mit `adopt` gilt eine vorhandene mit genau diesem Text als geschrieben. */
async function writeOnce(
  files: EnvironmentFiles,
  workFolder: AbsolutePath,
  entry: EntryPath,
  text: string,
  adopt: boolean
): Promise<HandoffWrite> {
  const folder = await files.makeFolder(workFolder, HANDOFFS_FOLDER, { parents: true })
  if (typeof folder === 'object') return folder
  const created = await files.createExclusive(workFolder, entry, text)
  if (!('reason' in created)) return { ok: true }
  if (created.reason !== 'exists' || !adopt) return created
  const existing = await files.readText(workFolder, entry)
  return !('reason' in existing) && existing.text === text ? { ok: true } : created
}
