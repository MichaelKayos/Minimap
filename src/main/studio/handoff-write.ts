/**
 * Legt einen Auftrag an (design-studio/17, S7, S8): Prototyp und Rückmeldungen
 * liest es aus der `.minimap/studio/` des Fensters, gegen den gelesenen Stand
 * der Oberfläche (`version`), und friert sie in eine Datei im Arbeitsordner der
 * empfangenden Session ein, genau einmal und nie über eine vorhandene Datei
 * (`createExclusive`). Danach schreibt die App nicht mehr hinein (S8).
 */
import { childEntry, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import { handoffText, type HandoffItem, type HandoffWords } from '../../shared/studio/handoff'
import { isStudioId } from '../../shared/studio/ids'
import type { StudioWriteReason } from '../../shared/studio/model'
import { readPrototypeText } from '../../shared/studio/prototype-file'
import type { EnvironmentFiles } from '../ports/environment-files'
import { readNoteText } from './note-file'
import { noteEntry } from './notes'
import { prototypeEntry, STUDIO_FOLDER } from './read'

const HANDOFFS_FOLDER = childEntry(STUDIO_FOLDER, 'handoffs')

/** Die Datei eines Auftrags; `undefined` für eine ID, die die App nicht schreibt. */
function handoffEntry(id: string): EntryPath | undefined {
  return isStudioId('ho', id) ? childEntry(HANDOFFS_FOLDER, `${id}.md`) : undefined
}

/** Was die Oberfläche für den Auftrag gewählt hat: je Rückmeldung der gelesene Stand und die Nummer von jetzt. */
export interface HandoffRequest {
  id: string
  prototype: string
  instruction: string
  items: { note: string; version: string; no: string }[]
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
  { createdAt, words, adopt = false }: { createdAt: string; words: HandoffWords; adopt?: boolean }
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
  const text = handoffText({ id: request.id, prototype, createdAt, instruction: request.instruction, items }, words)
  const folder = await files.makeFolder(workFolder, HANDOFFS_FOLDER, { parents: true })
  if (typeof folder === 'object') return folder
  const created = await files.createExclusive(workFolder, entry, text)
  if (!('reason' in created)) return { ok: true }
  if (created.reason !== 'exists' || !adopt) return created
  const existing = await files.readText(workFolder, entry)
  return !('reason' in existing) && existing.text === text ? { ok: true } : created
}
