/**
 * Schreiben eines Skill-Ordners (workflows/31, ADR 0035), Datei für Datei mit Rücknahme: Der Port kennt
 * kein Verschieben von Ordnern, darum keine Temp-Kopie zum Tauschen, die auch kurz als fremder Skill in
 * `skills/` läge. `SKILL.md` kommt zuerst: Bricht es danach ab, trägt der Ordner den Marker, und sein
 * Fingerabdruck passt nicht (*abweichend*, mit Bestätigung ersetzbar); nie ein Ordner ohne Marker.
 * Scheitert ein Schritt, nimmt es die schon geschriebenen zurück, in umgekehrter Folge, und löscht nur
 * Ordner, die es selbst angelegt hat, und nur leer.
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../../shared/brands'
import { SKILL_FILE, type SkillFile, type SkillTarget, type SkillWriteReason } from '../../../shared/workflows/skill'
import type { EnvironmentFiles, FileReason } from '../../ports/environment-files'
import { folderEntry, type DiskFile } from './read'

type WriteFiles = Pick<
  EnvironmentFiles,
  'kind' | 'update' | 'createExclusive' | 'makeFolder' | 'remove' | 'removeEmptyFolder'
>

type Failure = Extract<SkillWriteReason, 'file-changed' | 'write-failed' | 'rollback-failed'>

/** Ein Grund des Ports beim Schreiben in den Worten der Skills. */
const failureOf = (reason: FileReason): Failure =>
  reason === 'changed' || reason === 'exists' || reason === 'missing' ? 'file-changed' : 'write-failed'

/** `SKILL.md` zuerst, dann die übrigen nach Pfad. */
const ordered = (files: readonly SkillFile[]) =>
  [...files].sort((a, b) => (a.path === SKILL_FILE ? -1 : b.path === SKILL_FILE ? 1 : a.path < b.path ? -1 : 1))

const entryOf = (base: EntryPath, path: string) => childEntry(base, ...path.split('/'))

interface Writer {
  /** Ordner, die dieses Schreiben angelegt hat, in der Folge des Anlegens. */
  created: EntryPath[]
  undo: (() => Promise<boolean>)[]
}

/** Legt einen Ordner an, wenn er fehlt; ein vorhandener muss ein Ordner sein, kein Verweis. */
async function ensureFolder(
  files: WriteFiles,
  environment: AbsolutePath,
  path: EntryPath,
  writer: Writer
): Promise<Failure | undefined> {
  const made = await files.makeFolder(environment, path)
  if (typeof made === 'object') return failureOf(made.reason)
  if (made === 'created') writer.created.push(path)
  else if ((await files.kind(environment, path, { follow: false })) !== 'folder') return 'file-changed'
  return undefined
}

async function ensureFolders(
  files: WriteFiles,
  environment: AbsolutePath,
  folders: readonly EntryPath[],
  writer: Writer
): Promise<Failure | undefined> {
  for (const folder of folders) {
    const failed = await ensureFolder(files, environment, folder, writer)
    if (failed) return failed
  }
  return undefined
}

/** Die Ordner vom Projekt bis `path` (ohne die Wurzel), der Reihe nach. */
function chain(path: EntryPath): EntryPath[] {
  const folders: EntryPath[] = []
  for (const name of path.split('/')) {
    const next = childEntry(folders.at(-1) ?? ROOT_ENTRY, name)
    if (next) folders.push(next)
  }
  return folders
}

async function writeOne(
  files: WriteFiles,
  environment: AbsolutePath,
  folder: EntryPath,
  file: SkillFile,
  before: DiskFile | undefined,
  writer: Writer
): Promise<Failure | undefined> {
  const path = entryOf(folder, file.path)
  if (!path) return 'write-failed'
  if (before?.text === file.text) return undefined
  if (before) {
    const written = await files.update(environment, path, () => file.text, { expect: { version: before.version } })
    if ('reason' in written) return failureOf(written.reason)
    writer.undo.push(async () => {
      const back = await files.update(environment, path, () => before.text, { expect: { version: written.version } })
      return !('reason' in back)
    })
    return undefined
  }
  const parent = chain(path).slice(chain(folder).length, -1)
  const blocked = await ensureFolders(files, environment, parent, writer)
  if (blocked) return blocked
  const made = await files.createExclusive(environment, path, file.text)
  if ('reason' in made) return failureOf(made.reason)
  writer.undo.push(async () => (await files.remove(environment, path, { expect: made })) === 'removed')
  return undefined
}

async function removeOne(
  files: WriteFiles,
  environment: AbsolutePath,
  folder: EntryPath,
  file: DiskFile,
  writer: Writer
) {
  const path = entryOf(folder, file.path)
  if (!path) return 'write-failed'
  const removed = await files.remove(environment, path, { expect: { version: file.version } })
  if (removed !== 'removed') return failureOf(removed.reason)
  writer.undo.push(async () => !('reason' in (await files.createExclusive(environment, path, file.text))))
  return undefined
}

/** Nimmt alles zurück, was `writer` getan hat; `false`, wenn ein Schritt nicht ging. */
async function rollBack(files: WriteFiles, environment: AbsolutePath, writer: Writer): Promise<boolean> {
  let complete = true
  for (const step of [...writer.undo].reverse()) complete = (await step()) && complete
  for (const folder of [...writer.created].reverse())
    complete = (await files.removeEmptyFolder(environment, folder)) === 'removed' && complete
  return complete
}

async function steps(
  files: WriteFiles,
  environment: AbsolutePath,
  folder: EntryPath,
  before: readonly DiskFile[],
  next: readonly SkillFile[],
  writer: Writer
): Promise<Failure | undefined> {
  const blocked = await ensureFolders(files, environment, chain(folder), writer)
  if (blocked) return blocked
  for (const file of ordered(next)) {
    const failed = await writeOne(
      files,
      environment,
      folder,
      file,
      before.find((old) => old.path === file.path),
      writer
    )
    if (failed) return failed
  }
  for (const old of before.filter((file) => !next.some((item) => item.path === file.path))) {
    const failed = await removeOne(files, environment, folder, old, writer)
    if (failed) return failed
  }
  return undefined
}

/**
 * Schreibt `next` in den Ordner `name` des Ziels, gegen den gelesenen Stand `before` (leer für einen neuen
 * Ordner). Ganz oder gar nicht: Scheitert ein Schritt, ist der Ordner wieder, wie er war (`write-failed`,
 * `file-changed`), oder es meldet `rollback-failed`.
 */
export async function writeSkillFolder(
  files: WriteFiles,
  environment: AbsolutePath,
  target: SkillTarget,
  name: string,
  before: readonly DiskFile[],
  next: readonly SkillFile[]
): Promise<Failure | undefined> {
  const folder = folderEntry(target, name)
  if (!folder) return 'write-failed'
  const writer: Writer = { created: [], undo: [] }
  const failed = await steps(files, environment, folder, before, next, writer)
  if (!failed) return undefined
  return (await rollBack(files, environment, writer)) ? failed : 'rollback-failed'
}

/** Löscht den ganzen Ordner eines eigenen Skills; der Ordner der Skills darüber bleibt, auch leer (S16). */
export async function removeSkillFolder(
  files: Pick<EnvironmentFiles, 'remove'>,
  environment: AbsolutePath,
  folder: EntryPath
): Promise<Failure | undefined> {
  const removed = await files.remove(environment, folder, { recursive: true })
  return removed === 'removed' ? undefined : failureOf(removed.reason)
}
