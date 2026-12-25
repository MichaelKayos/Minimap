/**
 * Liest die Ablage des Studios aus dem Ordner des Fensters (S8): die
 * Prototypen unter `.minimap/studio/prototypes/`, die Zahl offener
 * Rückmeldungen je Prototyp aus `notes/` und die Clickdummies unter
 * `.scratch/` ohne Prototyp. Worktrees liest es nicht: Ihre Kopien sind der
 * Stand beim Abzweigen. Eine Datei, die ausfällt, verhindert die übrigen nicht.
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath, type SessionId } from '../../shared/brands'
import { STUDIO_FOLDER } from '../../shared/studio/folder'
import { splitHead } from '../../shared/frontmatter'
import { isRecord } from '../../shared/util/as-object'
import {
  CLICKDUMMY_FILE,
  CLICKDUMMY_FOLDER,
  CLICKDUMMY_ROOT,
  clickdummyAt,
  unsetClickdummies,
  type Clickdummy
} from '../../shared/studio/clickdummy'
import { isStudioId } from '../../shared/studio/ids'
import { hasConflictMarkers, readPrototypeText, type Prototype } from '../../shared/studio/prototype-file'
import type { StudioEntry, StudioProblem, StudioSnapshot } from '../../shared/studio/model'
import { readYamlHead } from '../../shared/yaml-head'
import type { EnvironmentFiles } from '../ports/environment-files'
import { MAX_NOTE_HEAD } from './note-file'

/** Die Ordner der Ablage, relativ zur Umgebung. */
export const PROTOTYPES_FOLDER = childEntry(STUDIO_FOLDER, 'prototypes')
const NOTES_FOLDER = childEntry(STUDIO_FOLDER, 'notes')

/** Die Datei eines Prototyps; `undefined` für eine ID, die die App nicht schreibt. */
export function prototypeEntry(id: string): EntryPath | undefined {
  return isStudioId('pr', id) ? childEntry(PROTOTYPES_FOLDER, `${id}.json`) : undefined
}

/** So viele Dateien je Ordner liest das Studio höchstens. */
const MAX_FILES = 500

/** Die Dateien eines Ordners mit Präfix und Endung, nach Namen sortiert; fehlt er, keine. */
async function filesIn(
  files: Pick<EnvironmentFiles, 'list'>,
  environment: AbsolutePath,
  folder: EntryPath,
  pattern: RegExp
): Promise<string[]> {
  const listed = await files.list(environment, folder)
  if ('reason' in listed) return []
  return listed
    .filter(({ kind, name }) => kind === 'file' && pattern.test(name))
    .map(({ name }) => name)
    .sort()
    .slice(0, MAX_FILES)
}

/**
 * Wie viele Rückmeldungen je Prototyp noch nicht erledigt sind. Liest nur
 * `prototype` und `review` aus dem Frontmatter, nachsichtig; eine Datei mit
 * Konfliktmarken oder ohne lesbares Frontmatter zählt nicht. Ticket 15 liest
 * Rückmeldungen ganz.
 */
async function openNoteCounts(files: EnvironmentFiles, environment: AbsolutePath): Promise<Map<string, number>> {
  const counts = new Map<string, number>()
  for (const name of await filesIn(files, environment, NOTES_FOLDER, /^an-.+\.md$/)) {
    const read = await files.readText(environment, childEntry(NOTES_FOLDER, name)!)
    if ('reason' in read || hasConflictMarkers(read.text)) continue
    const head = splitHead(read.text)
    const data = head && readYamlHead(head.yaml, { ignore: 'warnings', maxLength: MAX_NOTE_HEAD })?.data
    if (!isRecord(data) || typeof data['prototype'] !== 'string' || data['review'] === 'resolved') continue
    counts.set(data['prototype'], (counts.get(data['prototype']) ?? 0) + 1)
  }
  return counts
}

/** Die Unterordner eines Ordners; fehlt er, keine. */
async function foldersIn(files: EnvironmentFiles, environment: AbsolutePath, folder: EntryPath): Promise<string[]> {
  const listed = await files.list(environment, folder)
  if ('reason' in listed) return []
  return listed.filter(({ kind }) => kind === 'folder').map(({ name }) => name)
}

/** Die Clickdummies nach der Konvention `.scratch/<bereich>/prototype/<thema>/clickdummy.html` unter `environment`. */
export async function findClickdummies(files: EnvironmentFiles, environment: AbsolutePath): Promise<Clickdummy[]> {
  const root = childEntry(ROOT_ENTRY, CLICKDUMMY_ROOT)
  const found: Clickdummy[] = []
  for (const area of await foldersIn(files, environment, root)) {
    const prototypes = childEntry(root, area, CLICKDUMMY_FOLDER)
    if (!prototypes) continue
    for (const topic of await foldersIn(files, environment, prototypes)) {
      const entry = childEntry(prototypes, topic, CLICKDUMMY_FILE)
      const clickdummy = entry && clickdummyAt(entry)
      if (clickdummy && (await files.kind(environment, entry)) === 'file') found.push(clickdummy)
    }
  }
  return found
}

/** Ein Prototyp aus seiner Datei, oder warum sie ausfällt. */
async function readEntry(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  name: string,
  openNotes: Map<string, number>,
  sessions: Readonly<Record<string, SessionId>>
): Promise<StudioEntry | StudioProblem | undefined> {
  const read = await files.readText(environment, childEntry(PROTOTYPES_FOLDER, name)!)
  // Eben gelöscht oder gerade nicht lesbar: Der Wächter meldet den nächsten Stand.
  if ('reason' in read) return read.reason === 'not-text' ? { file: name, reason: 'invalid-format' } : undefined
  const parsed = readPrototypeText(read.text)
  if ('reason' in parsed) return { file: name, reason: parsed.reason }
  const id = parsed.kind === 'ok' ? parsed.prototype.id : (parsed.preview.id ?? name.replace(/\.json$/, ''))
  const shared = { file: name, version: read.version, openNotes: openNotes.get(id) ?? 0, session: sessions[id] }
  if (parsed.kind === 'ok') {
    // Die Datei heißt wie ihre ID: Sonst fänden Ändern und Löschen sie nicht.
    if (name !== `${id}.json`) return { file: name, reason: 'invalid-fields' }
    return { kind: 'editable', ...parsed.prototype, ...shared }
  }
  const { name: shown, schemaVersion } = parsed.preview
  return { kind: 'newer', id, name: shown, schemaVersion, ...shared }
}

/**
 * Die gültigen Prototypen im Ordner des Fensters, nach Dateinamen; was
 * ausfällt oder neuer ist, fehlt. Für Regeln, die nur die Dateien brauchen.
 */
export async function readPrototypes(
  files: Pick<EnvironmentFiles, 'list' | 'readText'>,
  environment: AbsolutePath
): Promise<Prototype[]> {
  const found: Prototype[] = []
  for (const name of await filesIn(files, environment, PROTOTYPES_FOLDER, /^pr-.+\.json$/)) {
    const read = await files.readText(environment, childEntry(PROTOTYPES_FOLDER, name)!)
    const parsed = 'reason' in read ? undefined : readPrototypeText(read.text)
    if (parsed && 'kind' in parsed && parsed.kind === 'ok' && name === `${parsed.prototype.id}.json`)
      found.push(parsed.prototype)
  }
  return found
}

/** Der Stand des Studios im Ordner des Fensters, ohne Zähler. */
export async function readStudio(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  sessions: Readonly<Record<string, SessionId>>
): Promise<Omit<StudioSnapshot, 'revision'>> {
  const openNotes = await openNoteCounts(files, environment)
  const prototypes: StudioEntry[] = []
  const problems: StudioProblem[] = []
  for (const name of await filesIn(files, environment, PROTOTYPES_FOLDER, /^pr-.+\.json$/)) {
    const read = await readEntry(files, environment, name, openNotes, sessions)
    if (!read) continue
    if ('reason' in read) problems.push(read)
    else prototypes.push(read)
  }
  const editable = prototypes.flatMap((entry) => (entry.kind === 'editable' ? [entry] : []))
  return { prototypes, problems, unset: unsetClickdummies(await findClickdummies(files, environment), editable) }
}
